"""Linha de comando do VIACE: python -m viace <comando> --help"""
from __future__ import annotations

import argparse
import collections
import json
import sys
from pathlib import Path

from . import brief as _brief, conversao, desempenho, engenharia, outliers, saturacao
from .adaptadores.base import FonteIndisponivel, Inacessivel
from .adaptadores import tokscript
from .adaptadores.manual import referencia_manual
from .biblioteca import Biblioteca
from .campos import VERIFICADO, ESTIMADO, campo, numero, valor
from .descoberta import descobrir, guardar, guardar_linha_de_base, registrar_inacessivel
from .taxonomia import gerar_consultas


def _p(x):
    print(json.dumps(x, ensure_ascii=False, indent=2))


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="viace", description="Viral Intelligence & Audience Conversion Engine")
    ap.add_argument("--raiz", help="pasta da biblioteca (padrão: inteligencia/ do repositório)")
    sub = ap.add_subparsers(dest="cmd", required=True)

    s = sub.add_parser("consultas", help="mostra as próximas consultas de busca (com rodízio)")
    s.add_argument("--categoria", choices=["terror", "nao-terror"])
    s.add_argument("--n", type=int, default=8)

    s = sub.add_parser("descobrir", help="descoberta automática (YouTube Data API; precisa de YOUTUBE_API_KEY)")
    s.add_argument("--categoria", choices=["terror", "nao-terror"])
    s.add_argument("--consultas", type=int, default=3)
    s.add_argument("--por-consulta", type=int, default=10)
    s.add_argument("--sem-linha-de-base", action="store_true")

    s = sub.add_parser("importar-tokscript", help="importa um JSON salvo de uma ferramenta do tokscript")
    s.add_argument("arquivo")
    s.add_argument("--categoria", default="indefinida", choices=["terror", "nao-terror", "indefinida"])
    s.add_argument("--sub", action="append", default=[])
    s.add_argument("--como-linha-de-base", action="store_true", help="o JSON é a lista de vídeos de UM criador")

    s = sub.add_parser("enviar", help="envia uma referência manual")
    s.add_argument("url")
    s.add_argument("--nota")
    s.add_argument("--por", default="joao")
    s.add_argument("--categoria", default="indefinida", choices=["terror", "nao-terror", "indefinida"])
    s.add_argument("--sub", action="append", default=[])
    s.add_argument("--titulo")
    s.add_argument("--criador")
    for m in ("views", "likes", "comentarios", "compartilhamentos"):
        s.add_argument(f"--{m}")
    s.add_argument("--fonte", help="de onde vieram os números (obrigatório para entrarem como verificados)")
    s.add_argument("--estimado", action="store_true")

    s = sub.add_parser("criador", help="registra totais de um criador (base agregada para outlier)")
    s.add_argument("plataforma")
    s.add_argument("criador")
    s.add_argument("--total-views")
    s.add_argument("--total-videos")
    s.add_argument("--seguidores")
    s.add_argument("--fonte", required=True)

    s = sub.add_parser("outliers", help="classifica desempenho relativo ao criador")
    s.add_argument("--ref", action="append")

    s = sub.add_parser("preparar-analise", help="gera o pedido de engenharia reversa de uma referência")
    s.add_argument("ref")

    s = sub.add_parser("registrar-analise", help="valida e guarda uma análise (JSON)")
    s.add_argument("arquivo")

    s = sub.add_parser("conversao", help="inteligência de conversão em seguidores (A/B/C)")
    s.add_argument("ref")
    s.add_argument("--proprio", action="store_true", help="é um vídeo do nosso canal")

    s = sub.add_parser("buscar", help="busca na biblioteca")
    s.add_argument("consulta")
    s.add_argument("--dimensao")
    s.add_argument("--n", type=int, default=10)

    s = sub.add_parser("brief", help="gera o Creative Intelligence Brief de um episódio")
    s.add_argument("episodio")
    s.add_argument("--pedido", required=True, help="tema/ideia do joao ou do roteirista")
    s.add_argument("--subgenero", default="")
    s.add_argument("--episodios", help="pasta de episódios (padrão: episodios/)")
    s.add_argument("--destino", help="pasta onde gravar brief.md/json (padrão: episodios/<episodio>/)")

    s = sub.add_parser("desempenho-importar", help="importa CSV de analytics publicado")
    s.add_argument("arquivo")
    s.add_argument("--plataforma", required=True, choices=["youtube", "tiktok", "instagram"])
    s.add_argument("--episodio")
    s.add_argument("--periodo")

    s = sub.add_parser("desempenho-relatorio", help="relatório por plataforma e correlações com o brief")
    s.add_argument("--saida")
    s.add_argument("--episodios")

    sub.add_parser("saturacao", help="padrões saturados no canal e nas referências")
    sub.add_parser("status", help="resumo da biblioteca")

    a = ap.parse_args(argv)
    bib = Biblioteca(a.raiz)
    try:
        return _rodar(a, bib)
    except (FonteIndisponivel, Inacessivel, ValueError, KeyError) as e:
        print(f"erro: {e}", file=sys.stderr)
        return 2


def _rodar(a, bib: Biblioteca) -> int:
    if a.cmd == "consultas":
        _p(gerar_consultas(a.categoria, bib.historico("consulta"), a.n))
    elif a.cmd == "descobrir":
        from .adaptadores.youtube_api import YouTubeAPI
        yt = YouTubeAPI()
        r = descobrir(bib, yt, a.categoria, a.consultas, a.por_consulta, not a.sem_linha_de_base)
        r["unidades_de_cota_usadas"] = yt.unidades
        _p(r)
        return 0 if not r["erros"] else 3
    elif a.cmd == "importar-tokscript":
        refs, falhas = tokscript.ler_arquivo(a.arquivo, categoria=a.categoria, subcategorias=a.sub)
        sit = collections.Counter()
        if a.como_linha_de_base:
            crs = {json.dumps(valor(r["criador"]), sort_keys=True) for r in refs if valor(r["criador"])}
            if len(crs) != 1:
                raise ValueError("linha de base precisa de vídeos de exatamente um criador")
            cr = json.loads(crs.pop())
            plat = refs[0]["plataforma"]
            ch = guardar_linha_de_base(bib, plat, cr, refs, "tokscript")
            _p({"linha_de_base": ch, "videos": len(refs), "falhas": falhas})
            return 0
        for r in refs:
            if r["acesso"]["status"] == "inacessivel":
                registrar_inacessivel(bib, r["url"], r["acesso"]["erro"], r["origem"], a.categoria)
                sit["inacessivel"] += 1
            else:
                sit[guardar(bib, r)] += 1
        _p({"resultado": dict(sit), "falhas": falhas})
    elif a.cmd == "enviar":
        met = {m: getattr(a, m) for m in ("views", "likes", "comentarios", "compartilhamentos") if getattr(a, m) is not None}
        r = referencia_manual(a.url, a.por, a.nota, a.categoria, a.sub, a.titulo, a.criador, met, a.fonte, a.estimado)
        _p({"ref": r["id"], "situacao": guardar(bib, r)})
    elif a.cmd == "criador":
        from .urls import slug
        ch = f"{a.plataforma}-{slug(a.criador)}"
        c = bib.ler("criadores", ch) or {"id": ch, "plataforma": a.plataforma, "criador": {"id": a.criador, "nome": a.criador}, "amostras": []}
        for k in ("total_views", "total_videos", "seguidores"):
            v = numero(getattr(a, k))
            if v is not None:
                c[k] = campo(v, VERIFICADO, a.fonte)
        bib.gravar("criadores", ch, c)
        bib.registrar("criador", criador=ch, fonte=a.fonte)
        _p(c)
    elif a.cmd == "outliers":
        for r in outliers.classificar_tudo(bib, a.ref):
            print(f"{r['ref']}: {r['classe']} (confiança {r['confianca']})")
            for x in r["raciocinio"]:
                print(f"   - {x}")
            for x in r["alertas"]:
                print(f"   ! {x}")
    elif a.cmd == "preparar-analise":
        p, met = engenharia.preparar(bib, a.ref)
        print(p)
    elif a.cmd == "registrar-analise":
        an = json.loads(Path(a.arquivo).read_text(encoding="utf-8"))
        erros = engenharia.registrar(bib, an)
        if erros:
            print("análise RECUSADA:")
            for e in erros:
                print(f" - {e}")
            return 1
        print(f"análise aceita: {an['ref_id']}")
    elif a.cmd == "conversao":
        _p(conversao.avaliar(bib, a.ref, a.proprio))
    elif a.cmd == "buscar":
        for i in bib.buscar(a.consulta, a.n, a.dimensao):
            print(f"[{i['dimensao']}] {i['nome']} ({i['status']}, {i['confianca']}) — {i['id']}")
    elif a.cmd == "brief":
        b = _brief.gerar(bib, a.episodio, a.pedido, a.subgenero, Path(a.episodios) if a.episodios else None,
                         destino=Path(a.destino) if a.destino else None)
        print(f"brief gravado em {a.destino or 'episodios/' + a.episodio}/brief.md ({len(b['mecanismos_recomendados'])} mecanismos)")
    elif a.cmd == "desempenho-importar":
        _p(desempenho.importar_csv(bib, a.arquivo, a.plataforma, a.episodio, a.periodo))
    elif a.cmd == "desempenho-relatorio":
        r = desempenho.relatorio(bib, Path(a.episodios) if a.episodios else None)
        md = desempenho.markdown(r)
        if a.saida:
            Path(a.saida).write_text(md, encoding="utf-8")
            print(f"relatório em {a.saida}")
        else:
            print(md)
    elif a.cmd == "saturacao":
        _p(saturacao.relatorio(bib.raiz.parent / "episodios", list(bib.insights())))
    elif a.cmd == "status":
        refs = list(bib.listar("referencias"))
        _p({"referencias": len(refs),
            "por_categoria": dict(collections.Counter(r.get("categoria") for r in refs)),
            "inacessiveis": sum(r.get("acesso", {}).get("status") == "inacessivel" for r in refs),
            "outliers": dict(collections.Counter((r.get("outlier") or {}).get("classe", "não calculado") for r in refs)),
            "criadores_com_base": sum(1 for _ in bib.listar("criadores")),
            "analises": sum(1 for _ in bib.listar("analises")),
            "desempenho_proprio": sum(1 for _ in bib.listar("desempenho")),
            "eventos_no_historico": len(bib.historico())})
    return 0


if __name__ == "__main__":
    sys.exit(main())
