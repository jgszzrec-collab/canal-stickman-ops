"""Detecção de padrões saturados (no nosso canal, nos nossos briefs e nas referências)."""
from __future__ import annotations

import collections
import json
import re
from pathlib import Path

from .transcricao import normalizar

# Tropos do gênero que tendem a cansar quando repetidos. Lista de partida,
# editável: não são proibições, são alertas de repetição.
TROPOS = {
    "tres-da-manha": r"\b(3|tres) (da|horas da) (manha|madrugada)\b|\b3 ?h\b|\b03[:h]00\b|\b3 am\b",
    "espelho": r"\bespelho",
    "baba-eletronica": r"\bbaba eletronica",
    "sosia": r"\bsosia|doppelganger|igual a (ele|ela)",
    "camera-gravando-a-noite": r"\b(celular|camera) gravando|deixou .{0,20}gravando",
    "batida-na-porta": r"\bbat(eu|eram|ida|idas|endo)\b.{0,20}\bporta|\bbatidas? na porta",
    "voz-imitando-familiar": r"\bvoz da (mae|mamae|pai)",
    "foi-so-um-sonho": r"\bera (so )?um sonho\b",
    "sonambulismo": r"\bsonambul|enquanto (ele|ela) dorm",
    "regras-misteriosas": r"\bregras?\b.{0,30}\b(nunca|nao)\b",
}


def tropos_do_canal(pasta_episodios: Path) -> dict:
    """Quantos episódios do canal já usaram cada tropo (roteiro + narração)."""
    uso = collections.defaultdict(list)
    for ep in sorted(p for p in pasta_episodios.iterdir() if p.is_dir()):
        # só o que foi de fato contado: narração; sem ela, a seção ROTEIRO do roteiro.md
        # (a tabela de conceitos descartados não conta como uso)
        texto = ""
        if (ep / "narracao.md").exists():
            texto = (ep / "narracao.md").read_text(encoding="utf-8")
        elif (ep / "roteiro.md").exists():
            r = (ep / "roteiro.md").read_text(encoding="utf-8")
            m = re.search(r"^## ROTEIRO\b(.*?)(?=^## (VALIDA|AVALIA|EMBALAGEM)|\Z)", r, re.S | re.M)
            texto = m.group(1) if m else r
        if not texto.strip():
            continue
        t = normalizar(texto)
        for tropo, rx in TROPOS.items():
            if re.search(rx, t):
                uso[tropo].append(ep.name)
    return dict(uso)


def briefs_recentes(pasta_episodios: Path, n: int = 3) -> list[dict]:
    bs = []
    for f in pasta_episodios.glob("*/brief.json"):
        try:
            bs.append(json.loads(f.read_text(encoding="utf-8")))
        except json.JSONDecodeError:
            continue
    bs.sort(key=lambda b: b.get("gerado_em", ""), reverse=True)
    return bs[:n]


def tags_nas_referencias(insights: list[dict]) -> tuple[collections.Counter, int]:
    por_ref = collections.defaultdict(set)
    for i in insights:
        if i["tipo"] == "mecanismo":
            por_ref[i["ref"]].update(i.get("tags", []))
    c = collections.Counter()
    for tags in por_ref.values():
        c.update(tags)
    return c, len(por_ref)


def relatorio(pasta_episodios: Path, insights: list[dict], limite_canal: int = 2) -> dict:
    tropos = tropos_do_canal(pasta_episodios)
    canal = {t: eps for t, eps in tropos.items() if len(eps) >= 1}
    recentes = briefs_recentes(pasta_episodios)
    tags_briefs = collections.Counter(t for b in recentes for t in b.get("tags_recomendadas", []))
    tags_ref, n_ref = tags_nas_referencias(insights)
    nicho = {t: k for t, k in tags_ref.items() if n_ref >= 4 and k / n_ref >= 0.5}
    return {
        "tropos_no_canal": canal,
        "tropos_saturados_no_canal": sorted(t for t, eps in canal.items() if len(eps) >= limite_canal),
        "tags_repetidas_nos_briefs": sorted(t for t, k in tags_briefs.items() if k >= 2),
        "tags_comuns_no_nicho": nicho,
        "referencias_analisadas": n_ref,
    }
