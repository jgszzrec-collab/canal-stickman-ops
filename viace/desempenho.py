"""Aprendizado com métricas próprias (o que aconteceu com os NOSSOS vídeos).

Entrada: CSV exportado do YouTube Studio, TikTok Studio ou Instagram (o joao
exporta, ou o agente 10 baixa). Uma linha por vídeo. Colunas reconhecidas em
português e inglês; o que não vier fica indisponível (nunca zero).

Cada vídeo é ligado ao episódio, ao roteiro e ao brief que o originou. O
relatório compara, por plataforma, seguidores por mil views entre vídeos
que usaram e que não usaram cada mecanismo. É correlação, não causa.
"""
from __future__ import annotations

import csv
import datetime as _dt
import re
import statistics as st
from pathlib import Path

from .biblioteca import Biblioteca
from .campos import INDISPONIVEL, VERIFICADO, agora, campo, indisponivel, numero
from .urls import identificar
from .transcricao import normalizar

COLUNAS = {
    "video": ["video", "video id", "id do video", "conteudo", "content", "url", "link", "video link", "link do video"],
    "titulo": ["titulo", "title", "titulo do video", "video title", "descricao"],
    "episodio": ["episodio", "episode", "ep"],
    "publicado_em": ["publicado em", "data de publicacao", "horario de publicacao do video", "publish time", "video publish time", "date", "data"],
    "views": ["views", "visualizacoes", "video views", "plays", "reproducoes", "visualizacoes do video"],
    "assistido_vs_deslizado": ["viewed vs swiped away", "assistido x deslizado", "assistido vs deslizado", "stayed to watch", "% de pessoas que continuaram assistindo"],
    "duracao_media_s": ["average view duration", "duracao media da visualizacao", "avg watch time", "average watch time", "tempo medio de visualizacao"],
    "pct_visto": ["average percentage viewed", "porcentagem media visualizada", "percentual medio assistido", "average percentage viewed (%)"],
    "conclusao": ["completion rate", "watched full video", "taxa de conclusao", "assistiram ao video completo", "watched full video (%)"],
    "reassistidas": ["rewatches", "replays", "reassistidas", "loops"],
    "compartilhamentos": ["shares", "compartilhamentos"],
    "comentarios": ["comments", "comentarios", "comments added"],
    "likes": ["likes", "curtidas", "gostei"],
    "seguidores": ["subscribers gained", "subscribers", "followers gained", "inscritos ganhos", "novos seguidores", "follows", "seguidores ganhos", "inscritos"],
}
PCT = {"assistido_vs_deslizado", "pct_visto", "conclusao"}


def _mapa(cabecalho: list[str]) -> dict:
    norm = {normalizar(c).strip(): c for c in cabecalho}
    m = {}
    for chave, nomes in COLUNAS.items():
        for n in nomes:
            if n in norm:
                m[chave] = norm[n]
                break
    return m


def _duracao(v):
    if v is None:
        return None
    s = str(v).strip()
    if re.fullmatch(r"\d+:\d{2}(:\d{2})?", s):
        partes = [int(x) for x in s.split(":")]
        return sum(p * 60 ** i for i, p in enumerate(reversed(partes)))
    return numero(s)


def importar_csv(bib: Biblioteca, caminho: str | Path, plataforma: str, episodio_padrao: str | None = None,
                 periodo: str | None = None) -> dict:
    caminho = Path(caminho)
    with open(caminho, encoding="utf-8-sig", newline="") as f:
        amostra = f.read(4096)
        f.seek(0)
        dial = csv.Sniffer().sniff(amostra, delimiters=",;\t")
        leitor = csv.DictReader(f, dialect=dial)
        mapa = _mapa(leitor.fieldnames or [])
        linhas = list(leitor)
    if "views" not in mapa:
        raise ValueError(f"CSV sem coluna de views reconhecível. Colunas: {leitor.fieldnames}")
    fonte = f"export {plataforma} ({caminho.name})"
    res = {"importados": 0, "ignorados": [], "colunas_reconhecidas": sorted(mapa), "colunas_ausentes": sorted(set(COLUNAS) - set(mapa))}
    for i, l in enumerate(linhas):
        bruto = {k: (l.get(c) or "").strip() for k, c in mapa.items()}
        if normalizar(bruto.get("video", "")).strip() in {"total", "totais"}:
            continue
        ident = identificar(bruto.get("video", "")) if bruto.get("video") else None
        ep = bruto.get("episodio") or episodio_padrao
        if ident:
            chave = f"{ident[0]}-{ident[1]}"
        elif ep:
            chave = f"{plataforma}-{ep}"
        elif bruto.get("video"):
            chave = f"{plataforma}-{re.sub(r'[^A-Za-z0-9_-]+', '', bruto['video'])[:40]}"
        else:
            res["ignorados"].append(f"linha {i + 2}: sem vídeo nem episódio")
            continue
        met = {}
        for k in COLUNAS:
            if k in ("video", "titulo", "episodio", "publicado_em"):
                continue
            v = _duracao(bruto.get(k)) if k == "duracao_media_s" else numero(bruto.get(k))
            if k not in mapa:
                met[k] = indisponivel("coluna ausente no export")
            elif v is None:
                met[k] = indisponivel("célula vazia no export")
            else:
                met[k] = campo(v, VERIFICADO, fonte)
        views = met["views"]["valor"]
        seg = met["seguidores"]["valor"]
        spm = round(seg / views * 1000, 3) if (views and seg is not None) else None
        snap = {"em": agora(), "periodo": periodo, "fonte": fonte, "metricas": met,
                "seguidores_por_mil": spm, "seguidores_por_mil_status": VERIFICADO if spm is not None else INDISPONIVEL}
        reg = bib.ler("desempenho", chave) or {"id": chave, "plataforma": plataforma, "snapshots": []}
        reg.update({"episodio": ep or reg.get("episodio"), "titulo": bruto.get("titulo") or reg.get("titulo"),
                    "publicado_em": bruto.get("publicado_em") or reg.get("publicado_em"),
                    "video": bruto.get("video") or reg.get("video")})
        reg["snapshots"].append(snap)
        reg["ultimo"] = snap
        bib.gravar("desempenho", chave, reg)
        res["importados"] += 1
    bib.registrar("desempenho-importado", plataforma=plataforma, arquivo=caminho.name, linhas=res["importados"])
    return res


def mecanismos_do_episodio(pasta_episodios: Path, ep: str | None) -> dict:
    """Liga o vídeo ao brief e ao roteiro. Prefere o que o roteiro declara ter usado."""
    if not ep:
        return {"fonte": "sem episódio", "tags": [], "ids": []}
    import json
    d = pasta_episodios / ep
    brief = None
    if (d / "brief.json").exists():
        brief = json.loads((d / "brief.json").read_text(encoding="utf-8"))
    usados = None
    if (d / "roteiro.md").exists():
        m = re.search(r"Mecanismos do brief usados:\s*(.+)", (d / "roteiro.md").read_text(encoding="utf-8"))
        if m:
            usados = [x.strip(" `") for x in re.split(r"[,;]", m.group(1)) if x.strip(" `") and x.strip().lower() != "nenhum"]
    if brief is None:
        return {"fonte": "sem brief", "tags": [], "ids": []}
    if usados is not None:
        tags = set()
        for sec in brief["secoes"].values():
            for r in sec:
                if r["id"] in usados:
                    tags.update(r.get("tags", []))
        return {"fonte": "roteiro declarou", "tags": sorted(tags), "ids": usados}
    return {"fonte": "brief recomendou (uso não declarado no roteiro)", "tags": brief.get("tags_recomendadas", []),
            "ids": brief.get("mecanismos_recomendados", [])}


def relatorio(bib: Biblioteca, pasta_episodios: Path | None = None, n_min: int = 3, gravar: bool = True) -> dict:
    pasta_episodios = Path(pasta_episodios or (bib.raiz.parent / "episodios"))
    regs = list(bib.listar("desempenho"))
    por_plat: dict[str, list] = {}
    for r in regs:
        u = r["ultimo"]
        lig = mecanismos_do_episodio(pasta_episodios, r.get("episodio"))
        por_plat.setdefault(r["plataforma"], []).append({
            "id": r["id"], "episodio": r.get("episodio"), "titulo": r.get("titulo"),
            "views": u["metricas"]["views"]["valor"], "spm": u["seguidores_por_mil"],
            "pct_visto": u["metricas"]["pct_visto"]["valor"], "assistido_vs_deslizado": u["metricas"]["assistido_vs_deslizado"]["valor"],
            "conclusao": u["metricas"]["conclusao"]["valor"], "compartilhamentos": u["metricas"]["compartilhamentos"]["valor"],
            "tags": lig["tags"], "ligacao": lig["fonte"]})
    achados, comparacoes = [], []
    for plat, vids in por_plat.items():
        com_spm = [v for v in vids if v["spm"] is not None]
        tags = sorted({t for v in com_spm for t in v["tags"]})
        for t in tags:
            a = [v["spm"] for v in com_spm if t in v["tags"]]
            b = [v["spm"] for v in com_spm if t not in v["tags"]]
            c = {"plataforma": plat, "tag": t, "n_com": len(a), "n_sem": len(b),
                 "mediana_com": round(st.median(a), 3) if a else None, "mediana_sem": round(st.median(b), 3) if b else None}
            if len(a) < n_min or len(b) < n_min:
                c["leitura"] = f"amostra insuficiente (mínimo {n_min} vídeos em cada grupo)"
            else:
                dif = c["mediana_com"] - c["mediana_sem"]
                c["leitura"] = ("vídeos com o mecanismo tiveram mais" if dif > 0 else "vídeos com o mecanismo tiveram menos" if dif < 0 else "sem diferença") \
                    + " seguidores por mil views (correlação, não causa)"
                if dif != 0:
                    achados.append({"nome": f"{t} x seguidores/mil views ({plat})", "dimensao": "canal", "tags": [t],
                                    "status": "canal-correlacao", "confianca": "baixa" if min(len(a), len(b)) < 8 else "media",
                                    "texto": f"Em {plat}, vídeos cujo roteiro usou '{t}' tiveram mediana de {c['mediana_com']} seguidores/mil views "
                                             f"contra {c['mediana_sem']} sem ele (n={len(a)} x {len(b)}). Correlação; pode haver outros fatores (tema, horário, distribuição).",
                                    "evidencia": [v["id"] for v in com_spm if t in v["tags"]]})
            comparacoes.append(c)
    hoje = _dt.date.today().isoformat()
    out = {"id": f"aprendizado-{hoje}", "gerado_em": agora(), "por_plataforma": por_plat,
           "comparacoes": comparacoes, "achados": achados}
    if gravar:
        if achados:
            bib.gravar("aprendizados", out["id"], {"id": out["id"], "gerado_em": out["gerado_em"], "achados": achados})
        bib.registrar("desempenho-relatorio", videos=len(regs), achados=len(achados))
    return out


def markdown(r: dict) -> str:
    L = [f"# Desempenho próprio — {r['gerado_em'][:10]}", "",
         "> Gerado por `python -m viace desempenho-relatorio`. Valores ausentes aparecem como \"—\" (indisponível, não zero).",
         "> Comparações são correlações; nenhuma prova causa.", ""]
    f = lambda x: "—" if x is None else (f"{x:,.0f}".replace(",", ".") if isinstance(x, (int, float)) and x >= 100 else str(x))
    for plat, vids in r["por_plataforma"].items():
        L += [f"## {plat}", "", "| Vídeo | Episódio | Views | Seg./mil views | % visto | Assistido x deslizado | Conclusão | Compart. | Ligação com o brief |",
              "|---|---|---|---|---|---|---|---|---|"]
        for v in sorted(vids, key=lambda v: -(v["spm"] or -1)):
            L.append(f"| {v['titulo'] or v['id']} | {v['episodio'] or '—'} | {f(v['views'])} | {f(v['spm'])} | {f(v['pct_visto'])} | "
                     f"{f(v['assistido_vs_deslizado'])} | {f(v['conclusao'])} | {f(v['compartilhamentos'])} | {v['ligacao']} |")
        L.append("")
    L += ["## Mecanismos x seguidores por mil views", ""]
    if not r["comparacoes"]:
        L.append("Sem vídeos ligados a briefs ainda.")
    for c in r["comparacoes"]:
        L.append(f"- {c['plataforma']} · `{c['tag']}`: com {c['mediana_com']} (n={c['n_com']}) x sem {c['mediana_sem']} (n={c['n_sem']}) — {c['leitura']}")
    return "\n".join(L) + "\n"
