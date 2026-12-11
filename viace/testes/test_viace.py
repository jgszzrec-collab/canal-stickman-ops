"""Testes do VIACE. Rode com: python -m unittest discover -s viace/testes -t .

Todos os dados aqui são SINTÉTICOS (inventados para teste) e ficam em pastas
temporárias; nada é gravado na biblioteca real.
"""
from __future__ import annotations

import io
import json
import shutil
import tempfile
import unittest
import urllib.error
from pathlib import Path
from urllib.parse import parse_qs, urlparse

from viace import brief, conversao, desempenho, engenharia, outliers
from viace.adaptadores.base import FonteIndisponivel, http_json
from viace.adaptadores.manual import referencia_manual
from viace.adaptadores.tokscript import normalizar_item
from viace.adaptadores.youtube_api import YouTubeAPI
from viace.biblioteca import Biblioteca
from viace.campos import numero, valor
from viace.descoberta import descobrir, guardar
from viace.taxonomia import gerar_consultas
from viace.urls import identificar

HOJE_ISO = "2026-12-11T00:00:00Z"


def vid(i: int) -> str:
    return f"vid{i:08d}"[:11]


class FakeYouTube:
    """Simula a YouTube Data API v3 com um catálogo sintético."""

    def __init__(self):
        self.videos: dict[str, dict] = {}
        self.canais: dict[str, dict] = {}
        self.busca: dict[str, list[str]] = {}
        self.chamadas = []

    def canal(self, cid, nome, views_lista, dur="PT55S", likes=None, coments=None, subs=500_000, titulos=None):
        ids = []
        for i, v in enumerate(views_lista):
            k = f"{cid[:4]}{i:07d}"[:11]
            self.video(k, cid, nome, titulos[i] if titulos else f"{nome} story {i}", v, dur,
                       likes=(likes[i] if likes else int(v * 0.04)), coments=(coments[i] if coments else int(v * 0.002)))
            ids.append(k)
        self.canais[cid] = {"id": cid, "snippet": {"title": nome}, "statistics": {
            "subscriberCount": str(subs), "viewCount": str(sum(views_lista)), "videoCount": str(len(views_lista))},
            "contentDetails": {"relatedPlaylists": {"uploads": "UU" + cid}}}
        return ids

    def video(self, k, cid, nome, titulo, views, dur="PT55S", likes=None, coments=None, publicado="2026-06-01T12:00:00Z"):
        st = {"viewCount": str(views)}
        if likes is not None:
            st["likeCount"] = str(likes)
        if coments is not None:
            st["commentCount"] = str(coments)
        self.videos[k] = {"id": k, "snippet": {"title": titulo, "channelId": cid, "channelTitle": nome, "publishedAt": publicado},
                          "statistics": st, "contentDetails": {"duration": dur}}

    def __call__(self, url):
        p = urlparse(url)
        rec = p.path.rsplit("/", 1)[-1]
        q = {k: v[0] for k, v in parse_qs(p.query).items()}
        self.chamadas.append(rec)
        if rec == "search":
            return {"items": [{"id": {"videoId": k}, "snippet": {"title": self.videos.get(k, {}).get("snippet", {}).get("title", "?"),
                                                                  "channelId": self.videos.get(k, {}).get("snippet", {}).get("channelId")}}
                              for k in self.busca.get(q["q"], [])]}
        if rec == "videos":
            return {"items": [self.videos[k] for k in q["id"].split(",") if k in self.videos]}
        if rec == "channels":
            return {"items": [self.canais[q["id"]]] if q["id"] in self.canais else []}
        if rec == "playlistItems":
            cid = q["playlistId"][2:]
            return {"items": [{"contentDetails": {"videoId": k}} for k, v in self.videos.items()
                              if v["snippet"]["channelId"] == cid]}
        raise AssertionError(rec)


VTT = """WEBVTT

00:00:00.500 --> 00:00:04.000
Every night the elevator stops at a floor that does not exist.

00:00:04.200 --> 00:00:09.000
Marta counts the buttons again and there are still only nine of them.

00:00:09.500 --> 00:00:15.000
On the third night she stays inside and the doors open on a hallway that smells like her childhood home.

00:00:15.200 --> 00:00:21.000
Her mother is waiting at the end of the hallway, and her mother died eleven years ago.

00:00:24.000 --> 00:00:25.500
She steps out.

00:00:25.800 --> 00:00:32.000
Follow for part 2, because the elevator never stops there twice.
"""


class Base(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.bib = Biblioteca(self.tmp / "inteligencia")
        self.eps = self.tmp / "episodios"
        self.eps.mkdir()
        self.yt = FakeYouTube()
        self.api = YouTubeAPI(chave="teste", http=self.yt)

    def tearDown(self):
        shutil.rmtree(self.tmp)

    def montar_catalogo(self):
        # canal de terror: normal ~20 mil; um vídeo com 400 mil
        ids = self.yt.canal("UChorror00001", "Canal Terror", [18_000, 22_000, 19_500, 25_000, 17_000, 21_000, 20_500, 23_000, 400_000],
                            titulos=[f"Terror Tales: night {i}" for i in range(8)] + ["Terror Tales: the elevator (Part 1)"])
        self.horror_viral = ids[-1]
        # canal não-terror: normal ~1 milhão; um vídeo com 9 milhões
        ids2 = self.yt.canal("UCstory00001", "Canal Historias", [900_000, 1_100_000, 1_000_000, 950_000, 1_200_000, 1_050_000, 9_000_000])
        self.story_viral = ids2[-1]
        # canal grande: vídeo com 3 milhões é o normal dele (popular, não excepcional)
        ids3 = self.yt.canal("UCbig0000001", "Canal Gigante", [3_100_000, 2_900_000, 3_000_000, 3_300_000, 2_800_000, 3_050_000])
        self.popular_normal = ids3[-1]
        self.yt.busca = {
            "horror story": [self.horror_viral, self.popular_normal],
            "cinematic short story": [self.story_viral],
        }


class TestCasosObrigatorios(Base):
    def test_1_referencia_viral_de_terror(self):
        self.montar_catalogo()
        r = descobrir(self.bib, self.api, consultas=2, por_consulta=5)
        self.assertGreaterEqual(r["novas"], 2)
        res = {x["ref"]: x for x in outliers.classificar_tudo(self.bib)}
        alvo = res[f"youtube-{self.horror_viral}"]
        self.assertEqual(alvo["classe"], "outlier-forte")
        self.assertEqual(alvo["base"]["tipo"], "amostra")
        self.assertTrue(any("mediana" in x for x in alvo["raciocinio"]))
        ref = self.bib.ler("referencias", f"youtube-{self.horror_viral}")
        self.assertEqual(ref["categoria"], "terror")
        self.assertEqual(ref["metricas"]["views"]["fonte"], "YouTube Data API v3")
        self.assertIn("coletado_em", ref)
        self.assertEqual(ref["origem"]["consulta"], "horror story")

    def test_1b_popular_nao_e_outlier(self):
        self.montar_catalogo()
        descobrir(self.bib, self.api, consultas=2, por_consulta=5)
        res = {x["ref"]: x for x in outliers.classificar_tudo(self.bib)}
        self.assertEqual(res[f"youtube-{self.popular_normal}"]["classe"], "normal-do-criador",
                         "3 milhões de views no canal que sempre faz 3 milhões não é outlier")

    def test_2_referencia_viral_nao_terror(self):
        self.montar_catalogo()
        descobrir(self.bib, self.api, categoria="nao-terror", consultas=1, por_consulta=5)
        ref = self.bib.ler("referencias", f"youtube-{self.story_viral}")
        self.assertEqual(ref["categoria"], "nao-terror")
        self.assertEqual(ref["subcategorias"], ["cinematografico"])
        res = outliers.classificar(ref, self.bib.ler("criadores", "youtube-ucstory00001"))
        self.assertIn(res["classe"], ("outlier", "outlier-forte"))

    def test_3_video_enviado_manualmente(self):
        with self.assertRaises(ValueError):
            referencia_manual("https://youtu.be/AAAAAAAAAAA", metricas={"views": "50000"})  # número sem fonte
        r = referencia_manual("https://youtu.be/AAAAAAAAAAA", nota="vi no feed", categoria="terror",
                              metricas={"views": "50.000"}, fonte="print do YouTube enviado pelo joao em 11/12")
        self.assertEqual(guardar(self.bib, r), "nova")
        ref = self.bib.ler("referencias", "youtube-AAAAAAAAAAA")
        self.assertEqual(ref["origem"]["tipo"], "manual")
        self.assertEqual(valor(ref["metricas"]["views"]), 50000)
        self.assertEqual(ref["metricas"]["likes"]["status"], "indisponivel")
        e = referencia_manual("https://youtu.be/BBBBBBBBBBB", metricas={"views": "80000"}, estimado=True)
        self.assertEqual(e["metricas"]["views"]["status"], "estimado")

    def test_4_metricas_incompletas(self):
        self.yt.video("CCCCCCCCCCC", "UCx", "X", "Sem likes", 12_345, likes=None, coments=None)
        ref = self.api.detalhes("https://www.youtube.com/shorts/CCCCCCCCCCC")
        self.assertIsNone(ref["metricas"]["likes"]["valor"])
        self.assertEqual(ref["metricas"]["likes"]["status"], "indisponivel")
        self.assertNotEqual(ref["metricas"]["likes"]["valor"], 0)
        self.assertEqual(ref["metricas"]["compartilhamentos"]["status"], "indisponivel")
        res = outliers.classificar(ref, None)
        self.assertEqual(res["classe"], "indeterminado")
        self.assertEqual(res["engajamento"]["status"], "indisponivel")

    def test_5_video_inacessivel(self):
        self.yt.busca = {"horror story": ["DDDDDDDDDDD"]}  # a busca devolve, mas videos.list não acha (privado/removido)
        r = descobrir(self.bib, self.api, categoria="terror", consultas=1)
        self.assertEqual(r["inacessiveis"], 1)
        ref = self.bib.ler("referencias", "youtube-DDDDDDDDDDD")
        self.assertEqual(ref["acesso"]["status"], "inacessivel")
        self.assertIsNone(valor(ref["metricas"]["views"]))
        self.assertEqual(outliers.classificar(ref, None)["classe"], "indeterminado")
        with self.assertRaises(ValueError):
            engenharia.preparar(self.bib, "youtube-DDDDDDDDDDD")

    def test_6_referencia_duplicada(self):
        formas = ["https://www.youtube.com/watch?v=EEEEEEEEEEE&t=10s", "https://youtu.be/EEEEEEEEEEE",
                  "youtube.com/shorts/EEEEEEEEEEE", "https://m.youtube.com/watch?v=EEEEEEEEEEE"]
        self.assertEqual({identificar(f) for f in formas}, {("youtube", "EEEEEEEEEEE")})
        self.montar_catalogo()
        descobrir(self.bib, self.api, categoria="terror", consultas=1)
        n = len(list(self.bib.listar("referencias")))
        self.yt.busca["horror story shorts"] = [self.horror_viral]
        self.yt.busca["horror story pov"] = [self.horror_viral]
        # mesma consulta não repete dentro da janela de descanso; as próximas trazem o mesmo vídeo
        r2 = descobrir(self.bib, self.api, categoria="terror", consultas=7)
        self.assertEqual(len(list(self.bib.listar("referencias"))), n)
        self.assertGreaterEqual(r2["duplicatas"], 1)
        self.assertNotIn("horror story", [c["consulta"] for c in r2["consultas"]])
        # envio manual do mesmo vídeo mescla origens em vez de duplicar
        guardar(self.bib, referencia_manual(f"https://youtu.be/{self.horror_viral}", nota="o joao também mandou"))
        ref = self.bib.ler("referencias", f"youtube-{self.horror_viral}")
        self.assertEqual(len(list(self.bib.listar("referencias"))), n)
        self.assertEqual(valor(ref["metricas"]["views"]), 400_000, "dado verificado não pode ser trocado por indisponível")
        self.assertIn("manual", [o["tipo"] for o in ref["origens"] if o])

    def test_7_views_fortes_engajamento_fraco(self):
        views = [20_000, 21_000, 19_000, 22_000, 20_500, 18_000, 300_000]
        likes = [800, 840, 760, 880, 820, 720, 900]  # o viral quase não teve likes
        self.yt.canal("UCweak000001", "Canal Fraco", views, likes=likes, coments=[40] * 7)
        alvo = list(self.yt.videos)[-1]
        self.yt.busca = {"horror story": [alvo]}
        descobrir(self.bib, self.api, categoria="terror", consultas=1)
        res = outliers.classificar_tudo(self.bib, [f"youtube-{alvo}"])[0]
        self.assertIn(res["classe"], ("outlier", "outlier-forte"))
        self.assertTrue(any("engajamento fraco" in a for a in res["alertas"]))
        self.assertLess(res["engajamento"]["relativo"], 0.5)

    def test_8_conversao_sem_evidencia_suficiente(self):
        r = referencia_manual("https://youtu.be/FFFFFFFFFFF", categoria="terror")
        guardar(self.bib, r)
        cv = conversao.avaliar(self.bib, "youtube-FFFFFFFFFFF")
        self.assertEqual(cv["A_verificado"]["status"], "indisponivel")
        self.assertIn("insuficiente", cv["conclusao"])
        self.assertTrue(cv["dados_faltando"])


class TestConfiabilidade(Base):
    def test_sem_chave_fonte_indisponivel_e_registrada(self):
        api = YouTubeAPI(chave=None)
        api.chave = None
        r = descobrir(self.bib, api, consultas=2)
        self.assertTrue(r["erros"])
        self.assertEqual(len(list(self.bib.listar("referencias"))), 0, "nenhuma referência inventada")
        self.assertEqual(self.bib.historico("consulta")[0]["status"], "falhou")

    def test_retry_em_503_e_desiste_com_erro_claro(self):
        tentativas = []

        def abrir(url, timeout):
            tentativas.append(1)
            if len(tentativas) < 3:
                raise urllib.error.HTTPError(url, 503, "x", {}, io.BytesIO(b"busy"))
            return io.BytesIO(b'{"ok": 1}')
        self.assertEqual(http_json("https://x/y", espera=0, abrir=abrir), {"ok": 1})
        self.assertEqual(len(tentativas), 3)

        def cota(url, timeout):
            raise urllib.error.HTTPError(url, 403, "x", {}, io.BytesIO(b"quotaExceeded"))
        with self.assertRaises(FonteIndisponivel):
            http_json("https://x/y", espera=0, abrir=cota)

    def test_tokscript_publish_date_nao_vira_data_de_publicacao(self):
        item = {"title": "T", "author": "a", "views": "100", "publish_date": "2026-12-11T17:03:05Z",
                "source_url": "https://www.tiktok.com/@a/video/7300000000000000001", "duration": "50"}
        ref = normalizar_item(item, {"tipo": "tokscript"})
        self.assertEqual(ref["publicado_em"]["status"], "indisponivel")
        self.assertEqual(ref["plataforma"], "tiktok")
        self.assertEqual(ref["metricas"]["compartilhamentos"]["status"], "indisponivel")

    def test_zero_e_vazio_sao_diferentes(self):
        self.assertEqual(numero("0"), 0)
        self.assertIsNone(numero(""))
        self.assertIsNone(numero("—"))

    def test_rodizio_de_consultas(self):
        h = [{"em": HOJE_ISO, "consulta": c["consulta"]} for c in gerar_consultas("terror", [], 500)]
        import datetime as dt
        self.assertEqual(gerar_consultas("terror", h, 5, hoje=dt.date(2026, 12, 11)), [])
        self.assertTrue(gerar_consultas("terror", h, 5, hoje=dt.date(2027, 1, 30)))


def analise_valida(ref_id):
    return {
        "ref_id": ref_id, "analista": "teste", "fontes_usadas": ["transcricao"],
        "dimensoes": {
            "conceito": [{"id": "lugar-impossivel", "nome": "Lugar que não deveria existir",
                          "descricao": "Um espaço banal ganha um andar a mais que só a protagonista percebe.",
                          "evidencia": [{"t": "00:00", "trecho": "the elevator stops at a floor that does not exist"}],
                          "por_que_funciona": "A contradição é entendida em um segundo e abre uma pergunta que só a história responde.",
                          "principio_transferivel": "Comece por uma impossibilidade concreta num espaço cotidiano.",
                          "status": "observado", "confianca": "alta", "tags": ["contradicao", "cotidiano"]}],
            "gancho": [{"id": "contagem", "nome": "Verificação que confirma o impossível",
                        "descricao": "A personagem confere e o mundo continua normal, o que piora a anomalia.",
                        "evidencia": [{"t": "00:04", "trecho": "there are still only nine of them"}],
                        "por_que_funciona": "A checagem racional falha, e o espectador perde a explicação fácil junto com ela.",
                        "principio_transferivel": "Deixe o personagem testar a explicação lógica e vê-la falhar.",
                        "status": "observado", "confianca": "media", "tags": ["verificacao-falha"]}],
            "narrativa": [{"id": "decisao-ativa", "nome": "Decisão ativa de entrar",
                           "descricao": "A protagonista escolhe ficar no elevador; o perigo é consequência de uma escolha.",
                           "evidencia": [{"t": "00:09", "trecho": "she stays inside"}],
                           "por_que_funciona": "Escolha ativa gera responsabilidade e torcida, diferente de vítima passiva.",
                           "principio_transferivel": "Faça o protagonista escolher se aproximar da anomalia.",
                           "status": "observado", "confianca": "media", "tags": ["decisao", "escalada"]}],
            "retencao": [{"id": "pior-noticia", "nome": "Cada frase piora a anterior",
                          "descricao": "Corredor familiar, depois a mãe, depois a informação de que ela morreu.",
                          "evidencia": [{"t": "00:15", "trecho": "her mother died eleven years ago"}],
                          "por_que_funciona": "Micro-revelações em degrau mantêm a sensação de descoberta contínua sem pausa.",
                          "principio_transferivel": "Organize a informação para que cada frase revele algo pior.",
                          "status": "observado", "confianca": "media", "tags": ["micro-revelacao", "escalada"]}],
            "emocao": [{"id": "saudade", "nome": "Medo misturado com saudade",
                        "descricao": "A ameaça tem o rosto de alguém amado.",
                        "evidencia": [{"t": "00:15", "trecho": "Her mother is waiting at the end of the hallway"}],
                        "por_que_funciona": "Desejo e medo puxam em direções opostas; o espectador entende por que ela iria.",
                        "principio_transferivel": "Dê à ameaça algo que o protagonista deseja.",
                        "status": "inferido", "confianca": "media", "tags": ["ambivalencia"]}],
            "payoff": [{"id": "passo-curto", "nome": "Final em uma ação curta",
                        "descricao": "O fim é um gesto de três palavras, sem explicar o que acontece.",
                        "evidencia": [{"t": "00:24", "trecho": "She steps out."}],
                        "por_que_funciona": "A ação sem consequência mostrada deixa a imaginação completar e gera comentário.",
                        "principio_transferivel": "Termine na decisão, não no resultado.",
                        "status": "hipotese", "confianca": "baixa", "tags": ["final-aberto"]}],
            "visual": [],
        },
        "lacunas": {"visual": "só transcrição"},
        "elementos": {e: "nao-observavel: teste" for e in engenharia.ELEMENTOS},
        "conversao_hipoteses": [{"nome": "Promessa de parte 2", "hipotese": "O pedido de seguir é amarrado a uma pergunta aberta.",
                                 "confianca": "baixa", "tags": ["serie"]}],
    }


class TestEngenhariaReversa(Base):
    def preparar_ref(self):
        r = referencia_manual("https://youtu.be/GGGGGGGGGGG", categoria="terror", titulo="Elevator (Part 1)",
                              transcricao=None)
        r["transcricao"] = {"status": "disponivel", "formato": "vtt", "texto": VTT, "fonte": "teste"}
        guardar(self.bib, r)
        return r["id"]

    def test_pedido_tem_metricas_objetivas(self):
        rid = self.preparar_ref()
        p, met = engenharia.preparar(self.bib, rid)
        self.assertTrue(Path(p).exists())
        self.assertEqual(met["linhas_isoladas"][0]["texto"], "She steps out.")
        self.assertEqual(met["pessoa_dominante"], "terceira")

    def test_analise_valida_aceita(self):
        rid = self.preparar_ref()
        self.assertEqual(engenharia.registrar(self.bib, analise_valida(rid)), [])

    def test_recusa_evidencia_inventada(self):
        rid = self.preparar_ref()
        a = analise_valida(rid)
        a["dimensoes"]["gancho"][0]["evidencia"] = [{"t": "00:04", "trecho": "the ghost screamed her name"}]
        erros = engenharia.registrar(self.bib, a)
        self.assertTrue(any("não encontrado" in e for e in erros))
        self.assertIsNone(self.bib.ler("analises", rid))

    def test_recusa_copia_do_roteiro(self):
        rid = self.preparar_ref()
        a = analise_valida(rid)
        a["dimensoes"]["conceito"][0]["principio_transferivel"] = "Escreva que every night the elevator stops at a floor that does not exist."
        self.assertTrue(any("copia" in e for e in engenharia.registrar(self.bib, a)))

    def test_recusa_visual_sem_ver_video_e_hipotese_alta(self):
        rid = self.preparar_ref()
        a = analise_valida(rid)
        a["dimensoes"]["visual"] = [dict(a["dimensoes"]["payoff"][0], id="v1", tipo="x",
                                         evidencia=[{"t": "00:10", "trecho": "corredor vermelho", "tipo": "visual"}])]
        a["dimensoes"]["payoff"][0]["confianca"] = "alta"
        erros = engenharia.registrar(self.bib, a)
        self.assertTrue(any("evidência visual" in e for e in erros))
        self.assertTrue(any("hipótese não pode ter confiança alta" in e for e in erros))

    def test_recusa_porque_raso(self):
        rid = self.preparar_ref()
        a = analise_valida(rid)
        a["dimensoes"]["gancho"][0]["por_que_funciona"] = "é bom"
        self.assertTrue(any("raso" in e for e in engenharia.registrar(self.bib, a)))


class TestPipelineCompleto(Base):
    def test_descoberta_ate_feedback(self):
        # 1. descoberta automática + 2. outliers
        self.montar_catalogo()
        descobrir(self.bib, self.api, consultas=2, por_consulta=5)
        outliers.classificar_tudo(self.bib)
        rid = f"youtube-{self.horror_viral}"
        # transcrição chega pelo tokscript (simulado aqui)
        ref = self.bib.ler("referencias", rid)
        ref["transcricao"] = {"status": "disponivel", "formato": "vtt", "texto": VTT, "fonte": "teste"}
        self.bib.gravar("referencias", rid, ref)
        # 3. engenharia reversa
        engenharia.preparar(self.bib, rid)
        self.assertEqual(engenharia.registrar(self.bib, analise_valida(rid)), [])
        # 4. conversão
        cv = conversao.avaliar(self.bib, rid)
        sinais = {s["sinal"] for s in cv["B_sinais"]}
        self.assertIn("serie", sinais)
        self.assertIn("chamada-para-continuar", sinais)
        self.assertIn("formato-assinatura", sinais)
        self.assertEqual(cv["A_verificado"]["status"], "indisponivel")
        self.assertIn("não prova", cv["conclusao"])
        # 5. biblioteca pesquisável
        achados = self.bib.buscar("mãe saudade elevador")
        self.assertTrue(achados)
        # 6. brief para o roteirista (episódio anterior com tropo repetido)
        (self.eps / "CURTO-01").mkdir()
        (self.eps / "CURTO-01" / "narracao.md").write_text("Às três da manhã alguém bateu na porta.", encoding="utf-8")
        (self.eps / "CURTO-02").mkdir()
        (self.eps / "CURTO-02" / "narracao.md").write_text("Era 3h da madrugada.", encoding="utf-8")
        b = brief.gerar(self.bib, "CURTO-09", "alguém amado volta de onde não deveria", "sobrenatural", self.eps)
        md = (self.eps / "CURTO-09" / "brief.md").read_text(encoding="utf-8")
        for i in range(1, 11):
            self.assertIn(f"## {i}.", md)
        self.assertIn("tres-da-manha", b["saturacao"]["tropos_saturados_no_canal"])
        self.assertIn("Orientação, não fórmula", md)
        self.assertTrue(b["mecanismos_recomendados"])
        self.assertIn(rid, md)
        # 7. o roteiro declara o que usou; 8. feedback de desempenho
        usado = b["mecanismos_recomendados"][0]
        (self.eps / "CURTO-09" / "roteiro.md").write_text(f"# x\nMecanismos do brief usados: {usado}\n", encoding="utf-8")
        csv_p = self.tmp / "studio.csv"
        linhas = ["Conteúdo,Título do vídeo,Episódio,Visualizações,Assistido x deslizado,Porcentagem média visualizada,Inscritos ganhos,Compartilhamentos",
                  "Total,,,999,,,,",
                  "https://youtube.com/shorts/OURS0000001,Elevador,CURTO-09,10000,72,81,25,",
                  "https://youtube.com/shorts/OURS0000002,Outro,CURTO-10,8000,60,70,0,3"]
        csv_p.write_text("\n".join(linhas), encoding="utf-8")
        imp = desempenho.importar_csv(self.bib, csv_p, "youtube")
        self.assertEqual(imp["importados"], 2)
        d1 = self.bib.ler("desempenho", "youtube-OURS0000001")
        self.assertEqual(d1["ultimo"]["seguidores_por_mil"], 2.5)
        self.assertEqual(d1["ultimo"]["metricas"]["compartilhamentos"]["status"], "indisponivel", "célula vazia não é zero")
        d2 = self.bib.ler("desempenho", "youtube-OURS0000002")
        self.assertEqual(d2["ultimo"]["seguidores_por_mil"], 0, "zero explícito continua zero")
        self.assertEqual(d2["ultimo"]["metricas"]["reassistidas"]["status"], "indisponivel")
        rel = desempenho.relatorio(self.bib, self.eps)
        v = {x["id"]: x for x in rel["por_plataforma"]["youtube"]}
        self.assertEqual(v["youtube-OURS0000001"]["ligacao"], "roteiro declarou")
        self.assertTrue(all("insuficiente" in c["leitura"] for c in rel["comparacoes"]),
                        "com 2 vídeos nenhuma correlação vira aprendizado")
        self.assertFalse(rel["achados"])
        self.assertIn("correlações", desempenho.markdown(rel).lower())
        # conversão do NOSSO vídeo usa dado verificado
        guardar(self.bib, referencia_manual("https://youtube.com/shorts/OURS0000001"))
        self.assertEqual(conversao.avaliar(self.bib, "youtube-OURS0000001", proprio=True)["A_verificado"]["status"], "verificado")

    def test_aprendizado_com_amostra_suficiente(self):
        (self.eps / "E").mkdir()
        for i in range(8):
            ep = f"E{i}"
            (self.eps / ep).mkdir()
            tags = ["final-aberto"] if i < 4 else ["final-explicado"]
            (self.eps / ep / "brief.json").write_text(json.dumps({"episodio": ep, "secoes": {}, "tags_recomendadas": tags,
                                                                   "mecanismos_recomendados": []}), encoding="utf-8")
        csv_p = self.tmp / "tt.csv"
        rows = ["Video,Episode,Video views,Followers gained"] + [f"https://www.tiktok.com/@c/video/73000000000000000{i},E{i},10000,{40 if i < 4 else 10}" for i in range(8)]
        csv_p.write_text("\n".join(rows), encoding="utf-8")
        desempenho.importar_csv(self.bib, csv_p, "tiktok")
        rel = desempenho.relatorio(self.bib, self.eps)
        self.assertTrue(rel["achados"])
        self.assertTrue(all(a["status"] == "canal-correlacao" for a in rel["achados"]))
        self.assertIn("Correlação", rel["achados"][0]["texto"])
        # o aprendizado volta para a biblioteca e entra nos próximos briefs
        self.assertTrue(any(i["tipo"] == "aprendizado" for i in self.bib.insights()))


if __name__ == "__main__":
    unittest.main()
