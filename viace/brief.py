"""Creative Intelligence Brief: o que a pesquisa sugere para o próximo roteiro.

Busca só o que é relevante na biblioteca (não carrega tudo no prompt), dá
peso à evidência (confiança, status, outlier, dado do próprio canal), evita
repetir o que os últimos briefs já recomendaram, aponta padrões saturados e
cita a evidência de cada recomendação. O roteirista decide o que usar.
"""
from __future__ import annotations

import collections
import json
from pathlib import Path

from .biblioteca import Biblioteca
from .campos import agora
from . import saturacao

SECOES = [
    ("direcao", "1. Direção narrativa recomendada", ("conceito", "narrativa")),
    ("referencias", "2. Insights das referências", ()),
    ("gancho", "3. Oportunidades de gancho", ("gancho",)),
    ("retencao", "4. Mecanismos de retenção", ("retencao",)),
    ("emocao", "5. Direção emocional", ("emocao",)),
    ("escalada", "6. Estratégia de escalada", ("narrativa", "retencao")),
    ("payoff", "7. Oportunidades de payoff", ("payoff",)),
    ("conversao", "8. Oportunidades de conversão em seguidores", ("conversao",)),
    ("evitar", "9. Padrões saturados a evitar", ()),
    ("evidencias", "10. Referências e evidências", ()),
]
PESO_CONF = {"alta": 3, "media": 2, "baixa": 1}
PESO_STATUS = {"observado": 1.0, "inferido": 0.7, "hipotese": 0.4, "canal-correlacao": 1.2}
PESO_OUTLIER = {"outlier-forte": 2.0, "outlier": 1.5, "provavel-outlier": 0.8, "acima-do-normal": 0.5}


def _pontuar(i: dict, rel_max: float, usados_recentes: set, saturadas: set) -> float:
    s = PESO_CONF.get(i.get("confianca"), 1) * PESO_STATUS.get(i.get("status"), 0.5)
    s += PESO_OUTLIER.get(i.get("outlier"), 0)
    if i["tipo"] == "aprendizado":
        s += 2  # dado do próprio canal vale mais que referência externa
    if rel_max:
        s += 3 * (i.get("relevancia", 0) / rel_max)
    tags = set(i.get("tags", []))
    if tags & usados_recentes:
        s -= 1.5
    if tags & saturadas:
        s -= 3
    return round(s, 2)


def gerar(bib: Biblioteca, episodio: str, pedido: str, subgenero: str = "", pasta_episodios: Path | None = None,
          por_secao: int = 3, gravar: bool = True, destino: Path | None = None) -> dict:
    pasta_episodios = Path(pasta_episodios or (bib.raiz.parent / "episodios"))
    todos = list(bib.insights())
    sat = saturacao.relatorio(pasta_episodios, todos)
    recentes = saturacao.briefs_recentes(pasta_episodios)
    usados = {t for b in recentes if b.get("episodio") != episodio for t in b.get("tags_recomendadas", [])}
    saturadas = set(sat["tags_repetidas_nos_briefs"]) | set(sat["tags_comuns_no_nicho"])

    achados = bib.buscar(f"{pedido} {subgenero}", limite=200)
    vistos = {a["id"] for a in achados}
    # o que não bateu na busca ainda entra, com relevância 0 (a biblioteca pode ser pequena)
    achados += [dict(i, relevancia=0) for i in todos if i["id"] not in vistos]
    rel_max = max((a.get("relevancia", 0) for a in achados), default=0)
    for a in achados:
        a["pontuacao"] = _pontuar(a, rel_max, usados, saturadas)
    achados.sort(key=lambda a: -a["pontuacao"])

    # anti-padrões observados nas referências vão para "evitar", nunca para recomendação
    anti = [a for a in achados if a["tipo"] == "mecanismo" and any(t.startswith("anti-padrao") for t in a.get("tags", []))]
    anti_ids = {a["id"] for a in anti}
    achados = [a for a in achados if a["id"] not in anti_ids]

    por_ref = collections.Counter()
    escolhidos: dict[str, list] = {}
    ja = set()

    def aceita(a, chave, dims, tags_sec, com_limite):
        if a["dimensao"] not in dims or a["id"] in ja:
            return False
        if chave == "escalada" and not ({"escalada", "micro-revelacao", "contador", "pior-noticia"} & set(a.get("tags", []))):
            return False
        if com_limite and a["ref"] and por_ref[a["ref"]] >= 2:
            return False  # diversidade: nenhuma referência domina o brief enquanto houver alternativa
        if set(a.get("tags", [])) and set(a.get("tags", [])) <= tags_sec:
            return False
        return True

    for chave, _, dims in SECOES:
        if not dims:
            continue
        lst, tags_sec = [], set()
        for com_limite in (True, False):
            for a in achados:
                if len(lst) >= por_secao:
                    break
                if aceita(a, chave, dims, tags_sec, com_limite):
                    lst.append(a)
                    ja.add(a["id"])
                    tags_sec |= set(a.get("tags", []))
                    if a["ref"]:
                        por_ref[a["ref"]] += 1
        escolhidos[chave] = lst

    refs_usadas = sorted({a["ref"] for l in escolhidos.values() for a in l if a["ref"]})
    tags_rec = sorted({t for l in escolhidos.values() for a in l for t in a.get("tags", [])})
    n_refs = sum(1 for _ in bib.listar("referencias"))
    n_an = sum(1 for _ in bib.listar("analises"))
    brief = {
        "episodio": episodio, "pedido": pedido, "subgenero": subgenero, "gerado_em": agora(),
        "biblioteca": {"referencias": n_refs, "analisadas": n_an, "insights": len(todos)},
        "secoes": {k: [_resumo(a) for a in v] for k, v in escolhidos.items()},
        "saturacao": sat, "referencias_usadas": refs_usadas, "tags_recomendadas": tags_rec,
        "mecanismos_recomendados": [a["id"] for l in escolhidos.values() for a in l],
        "anti_padroes": [_resumo(a) for a in anti],
    }
    if gravar:
        destino = Path(destino) if destino else pasta_episodios / episodio
        destino.mkdir(parents=True, exist_ok=True)
        (destino / "brief.json").write_text(json.dumps(brief, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        (destino / "brief.md").write_text(markdown(brief, bib), encoding="utf-8")
        bib.registrar("brief", episodio=episodio, mecanismos=len(brief["mecanismos_recomendados"]))
    return brief


def _resumo(a: dict) -> dict:
    m = a.get("mecanismo") or {}
    return {"id": a["id"], "tipo": a["tipo"], "ref": a.get("ref"), "url": a.get("url"), "titulo": a.get("titulo"),
            "dimensao": a["dimensao"], "nome": a["nome"], "status": a.get("status"), "confianca": a.get("confianca"),
            "outlier": a.get("outlier"), "por_que": m.get("por_que_funciona") or a.get("texto"),
            "principio": m.get("principio_transferivel"), "evidencia": m.get("evidencia") or a.get("evidencia"),
            "tags": a.get("tags", []), "pontuacao": a.get("pontuacao")}


def _linha(r: dict) -> str:
    if r.get("tipo") == "conversao":
        return (f"- **{r['nome']}** [{r['ref']}] — hipótese, sem dado de conversão: {r.get('por_que')}\n"
                f"  - Status: hipótese · confiança {r.get('confianca')}")
    fonte = f"[{r['ref']}]" if r.get("ref") else "[dados do canal]"
    p = r.get("principio") or r.get("por_que") or ""
    return (f"- **{r['nome']}** {fonte} — {p}\n"
            f"  - Por que pode funcionar: {r.get('por_que') or '-'}\n"
            f"  - Status: {r.get('status')} · confiança {r.get('confianca')}"
            + (f" · classe da referência: {r['outlier']}" if r.get("outlier") else ""))


def markdown(b: dict, bib: Biblioteca | None = None) -> str:
    L = [f"# Creative Intelligence Brief — {b['episodio']}", "",
         f"> Gerado em {b['gerado_em']} por `python -m viace brief`. Pedido: \"{b['pedido']}\""
         + (f" · subgênero: {b['subgenero']}" if b.get("subgenero") else ""),
         "> **Orientação, não fórmula.** O roteirista (agents/03-roteirista.md) segue os dois prompts do joao e decide o",
         "> que usar. A história continua original, completa e com 50 a 56 s. Nada aqui é previsão de views.",
         "",
         f"Base: {b['biblioteca']['referencias']} referências, {b['biblioteca']['analisadas']} analisadas, "
         f"{b['biblioteca']['insights']} insights.", ""]
    if b["biblioteca"]["analisadas"] < 5:
        L += ["**Aviso:** a biblioteca ainda tem poucas análises. Trate as recomendações como pistas, não como padrão do nicho.", ""]
    for chave, titulo, dims in SECOES:
        L.append(f"## {titulo}")
        if chave == "evitar":
            s = b["saturacao"]
            if s["tropos_no_canal"]:
                for t, eps in sorted(s["tropos_no_canal"].items()):
                    marca = "**saturado no canal**" if t in s["tropos_saturados_no_canal"] else "já usado"
                    L.append(f"- `{t}`: {marca} ({', '.join(eps)})")
            for r in b.get("anti_padroes", []):
                L.append(f"- Fraqueza observada em [{r['ref']}]: **{r['nome']}** — {r.get('principio') or r.get('por_que')}")
            if s["tags_repetidas_nos_briefs"]:
                L.append(f"- Mecanismos já recomendados em 2+ briefs recentes: {', '.join(s['tags_repetidas_nos_briefs'])}")
            if s["tags_comuns_no_nicho"]:
                L.append("- Comuns em metade ou mais das referências (diferenciar ou subverter): "
                         + ", ".join(f"{t} ({k})" for t, k in s["tags_comuns_no_nicho"].items()))
            if len(L) and L[-1].startswith("## "):
                L.append("- Nenhum padrão saturado detectado com os dados atuais.")
        elif chave == "referencias":
            refs = b["referencias_usadas"]
            if not refs:
                L.append("- Nenhuma referência analisada ainda.")
            for r in refs:
                ref = bib.ler("referencias", r) if bib else None
                if ref:
                    o = ref.get("outlier") or {}
                    tit = (ref.get("titulo") or {}).get("valor")
                    L.append(f"- [{r}] {tit} — {ref.get('categoria')} · outlier: {o.get('classe', 'não calculado')}"
                             f" ({o.get('confianca', '-')}) · {ref['url_canonica']}")
                    for raz in (o.get("raciocinio") or [])[:2]:
                        L.append(f"  - {raz}")
        elif chave == "evidencias":
            for k, lst in b["secoes"].items():
                for r in lst:
                    for ev in (r.get("evidencia") or [])[:2]:
                        if isinstance(ev, dict):
                            L.append(f"- {r['id']} @ {ev.get('t')}: \"{ev.get('trecho')}\"")
                        else:
                            L.append(f"- {r['id']}: {ev}")
            if L[-1].startswith("## "):
                L.append("- Sem evidências citáveis.")
        else:
            lst = b["secoes"].get(chave, [])
            if not lst:
                L.append("- Sem insight suficiente na biblioteca para esta seção. Use os prompts do roteirista.")
            for r in lst:
                L.append(_linha(r))
        L.append("")
    L += ["## Como registrar o uso",
          "No `roteiro.md`, acrescente a linha `Mecanismos do brief usados: <ids>` (ou `nenhum`). É isso que permite,",
          "depois da publicação, ligar o desempenho às decisões de roteiro (`python -m viace desempenho-relatorio`).", ""]
    return "\n".join(L)
