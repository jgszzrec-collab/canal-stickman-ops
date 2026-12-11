"""Detecção de outliers: o vídeo foi muito acima do NORMAL DO PRÓPRIO CRIADOR?

Não existe limiar universal de views aqui. Um vídeo com 50 mil views pode ser
outlier num canal que faz 2 mil, e um com 3 milhões pode ser rotina num canal
que faz 3 milhões. A comparação é sempre com vídeos parecidos do mesmo criador
(mesmo formato: curto ≤ 180 s ou longo), e o raciocínio fica guardado.
"""
from __future__ import annotations

import datetime as _dt
import math
import statistics as st

from .biblioteca import Biblioteca
from .campos import agora, valor
from .descoberta import chave_criador

N_MINIMO = 5          # menos que isso não dá para dizer o que é "normal" no criador
IDADE_MINIMA_DIAS = 3  # vídeo muito novo ainda está acumulando views
LIMITE_CURTO_S = 180

PARAMS = {  # razões e z relativos ao criador (ajustáveis, documentados no README)
    "forte": {"razao": 5.0, "z": 2.0},
    "outlier": {"razao": 2.5, "z": 1.5},
    "acima": {"razao": 1.3},
    "abaixo": {"razao": 0.7},
}


def _formato(dur):
    if dur is None:
        return None
    return "curto" if dur <= LIMITE_CURTO_S else "longo"


def _idade_dias(pub: str | None, hoje: _dt.datetime | None = None):
    if not pub:
        return None
    try:
        d = _dt.datetime.fromisoformat(pub.replace("Z", "+00:00"))
    except ValueError:
        return None
    if d.tzinfo is None:
        d = d.replace(tzinfo=_dt.timezone.utc)
    hoje = hoje or _dt.datetime.now(_dt.timezone.utc)
    return max((hoje - d).total_seconds() / 86400, 0)


def _engaj(likes, coments, views):
    if views in (None, 0) or likes is None:
        return None  # sem likes informados não há taxa (não é zero)
    return (likes + (coments or 0)) / views


def classificar(ref: dict, criador: dict | None, hoje: _dt.datetime | None = None) -> dict:
    razoes: list[str] = []
    views = valor(ref["metricas"].get("views"))
    dur = valor(ref.get("duracao_s"))
    idade = _idade_dias(valor(ref.get("publicado_em")), hoje)
    fmt = _formato(dur)
    res = {"calculado_em": agora(), "classe": "indeterminado", "confianca": "nenhuma", "raciocinio": razoes,
           "views": views, "formato": fmt, "idade_dias": round(idade, 1) if idade is not None else None,
           "base": None, "engajamento": None, "alertas": []}

    if ref.get("acesso", {}).get("status") == "inacessivel":
        razoes.append("Vídeo inacessível: sem dados para classificar.")
        return res
    if views is None:
        razoes.append("Views indisponíveis: não dá para comparar.")
        return res
    if idade is None:
        res["alertas"].append("data de publicação indisponível: idade do vídeo desconhecida")
    elif idade < IDADE_MINIMA_DIAS:
        razoes.append(f"Vídeo com {idade:.1f} dias: ainda acumulando views, classificação adiada.")
        res["classe"] = "jovem-demais"
        return res

    vids = []
    for a in (criador or {}).get("amostras", []):
        vids.extend(a["videos"])
    vistos, comparaveis = set(), []
    for v in vids:
        if v["ref"] == ref["id"] or v["ref"] in vistos or v.get("views") is None:
            continue
        vistos.add(v["ref"])
        if fmt and v.get("duracao_s") is not None and _formato(v["duracao_s"]) != fmt:
            continue
        iv = _idade_dias(v.get("publicado_em"), hoje)
        if iv is not None and iv < IDADE_MINIMA_DIAS:
            continue
        comparaveis.append(v)

    eng_alvo = _engaj(valor(ref["metricas"].get("likes")), valor(ref["metricas"].get("comentarios")), views)

    if len(comparaveis) >= N_MINIMO:
        vs = [v["views"] for v in comparaveis]
        logs = [math.log10(max(x, 1)) for x in vs]
        med, media = st.median(vs), st.mean(vs)
        mlog = st.median(logs)
        mad = st.median([abs(x - mlog) for x in logs]) * 1.4826
        disp = mad if mad > 0 else (st.pstdev(logs) or 0.1)
        z = (math.log10(max(views, 1)) - mlog) / disp
        razao = views / med if med else None
        pct = sum(1 for x in vs if x < views) / len(vs)
        res["base"] = {"tipo": "amostra", "n": len(vs), "mediana": med, "media": round(media), "z_robusto": round(z, 2),
                       "razao_vs_mediana": round(razao, 2) if razao else None, "percentil": round(pct * 100),
                       "formato_comparado": fmt or "todos"}
        razoes.append(f"Comparado com {len(vs)} vídeos {fmt or ''} do mesmo criador: mediana {med:,.0f}, média {media:,.0f}.".replace(",", "."))
        razoes.append(f"Este vídeo tem {views:,.0f} views = {razao:.2f}x a mediana; z robusto (log) = {z:.2f}; passa {pct:.0%} da amostra.".replace(",", "."))
        if media > 2 * med:
            razoes.append("A média está muito acima da mediana (o criador já tem outros picos); por isso a comparação usa a mediana.")
        p = PARAMS
        if razao >= p["forte"]["razao"] and z >= p["forte"]["z"]:
            res["classe"] = "outlier-forte"
        elif razao >= p["outlier"]["razao"] and z >= p["outlier"]["z"]:
            res["classe"] = "outlier"
        elif razao >= p["acima"]["razao"]:
            res["classe"] = "acima-do-normal"
        elif razao <= p["abaixo"]["razao"]:
            res["classe"] = "abaixo-do-normal"
        else:
            res["classe"] = "normal-do-criador"
        res["confianca"] = "alta" if len(vs) >= 20 and idade is not None else "media"
        if razao >= 2 and views < 10_000:
            razoes.append("Desempenho relativo alto, mas números absolutos pequenos: sinal real, porém com mais ruído.")
        if idade is not None:
            ids = [_idade_dias(v.get("publicado_em"), hoje) for v in comparaveis]
            ids = [i for i in ids if i is not None]
            if ids and idade > 3 * st.median(ids):
                res["alertas"].append("vídeo bem mais antigo que a amostra: parte da vantagem pode ser tempo acumulando views")
        engs = [_engaj(v.get("likes"), v.get("comentarios"), v["views"]) for v in comparaveis]
        engs = [e for e in engs if e is not None]
        if eng_alvo is not None and len(engs) >= N_MINIMO:
            me = st.median(engs)
            rel = eng_alvo / me if me else None
            res["engajamento"] = {"taxa": round(eng_alvo, 4), "mediana_criador": round(me, 4),
                                  "relativo": round(rel, 2) if rel else None, "status": "verificado"}
            if rel is not None and rel < 0.5 and res["classe"] in ("outlier", "outlier-forte"):
                res["alertas"].append("views fortes, engajamento fraco: alcance pode ter vindo de distribuição, não de conexão com o público")
                razoes.append(f"Engajamento (likes+comentários por view) de {eng_alvo:.2%}, só {rel:.0%} do normal do criador.")
        elif eng_alvo is not None:
            res["engajamento"] = {"taxa": round(eng_alvo, 4), "mediana_criador": None, "status": "sem base de comparação"}
        else:
            res["engajamento"] = {"taxa": None, "status": "indisponivel"}
        return res

    total_v = valor((criador or {}).get("total_views"))
    total_n = valor((criador or {}).get("total_videos"))
    if total_v and total_n:
        media = total_v / total_n
        razao = views / media
        res["base"] = {"tipo": "agregado-do-canal", "n": None, "media_estimada": round(media),
                       "razao_vs_media": round(razao, 2), "fonte": (criador.get("total_views") or {}).get("fonte")}
        razoes.append(f"Sem amostra de vídeos ({len(comparaveis)} comparáveis). Base estimada: {total_v:,.0f} views totais / {total_n} vídeos = média {media:,.0f}.".replace(",", "."))
        razoes.append(f"Este vídeo tem {razao:.1f}x essa média. A média de canal mistura formatos e é puxada para cima pelos próprios picos, então a razão real contra a mediana tende a ser MAIOR; mesmo assim é estimativa.")
        res["classe"] = "provavel-outlier" if razao >= PARAMS["outlier"]["razao"] else "inconclusivo"
        res["confianca"] = "baixa"
        res["engajamento"] = {"taxa": round(eng_alvo, 4) if eng_alvo is not None else None,
                              "status": "sem base de comparação" if eng_alvo is not None else "indisponivel"}
        return res

    razoes.append(f"Sem linha de base do criador ({len(comparaveis)} vídeos comparáveis; mínimo {N_MINIMO}) e sem totais do canal. "
                  "Views altas sozinhas não provam desempenho excepcional.")
    res["engajamento"] = {"taxa": round(eng_alvo, 4) if eng_alvo is not None else None,
                          "status": "sem base de comparação" if eng_alvo is not None else "indisponivel"}
    return res


def classificar_tudo(bib: Biblioteca, so: list[str] | None = None) -> list[dict]:
    saida = []
    for ref in list(bib.listar("referencias")):
        if so and ref["id"] not in so:
            continue
        ch = chave_criador(ref)
        crit = bib.ler("criadores", ch) if ch else None
        res = classificar(ref, crit)
        anterior = (ref.get("outlier") or {}).get("classe")
        ref["outlier"] = res
        if anterior and anterior != res["classe"]:
            ref.setdefault("historico", []).append({"em": agora(), "campo": "outlier.classe", "antes": anterior, "depois": res["classe"]})
        bib.gravar("referencias", ref["id"], ref)
        bib.registrar("outlier", ref=ref["id"], classe=res["classe"], confianca=res["confianca"])
        saida.append({"ref": ref["id"], **res})
    return saida
