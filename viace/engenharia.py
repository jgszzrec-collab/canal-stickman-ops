"""Engenharia reversa multidimensional.

Divisão de trabalho:
1. `preparar(ref)` calcula as métricas objetivas da transcrição e escreve um
   PEDIDO de análise (inteligencia/pedidos/<ref>.md) com o esquema exigido.
2. A sessão do Claude que faz o papel de analista lê o pedido, assiste/lê a
   referência e escreve a análise em JSON.
3. `registrar(ref, json)` VALIDA a análise antes de entrar na biblioteca:
   - cada mecanismo cita evidência (tempo + trecho curto) que existe de fato
     na transcrição, perto do tempo indicado;
   - cada mecanismo explica POR QUE pode funcionar e qual princípio transfere;
   - nada copiado: princípio e descrição não podem repetir 7+ palavras
     seguidas da transcrição, e citações têm no máximo 25 palavras;
   - status (observado / inferido / hipótese) e confiança coerentes;
   - evidência visual só vale se a análise declarar que viu o vídeo.
   Análise que não passa é recusada com a lista de problemas.
"""
from __future__ import annotations

import json

from .biblioteca import Biblioteca
from .campos import agora, valor
from .transcricao import ler, metricas, mmss, ngramas, palavras, seg, trecho_existe

DIMENSOES = {
    "conceito": "Concept Engineering: premissa, por que a ideia prende antes de qualquer execução",
    "gancho": "Hook Engineering: mecanismo de abertura, primeira promessa, primeira lacuna",
    "narrativa": "Narrative Architecture: protagonista, conflito, decisões, sequência da informação, estrutura",
    "retencao": "Retention Engineering: lacunas de curiosidade, micro-revelações, ritmo, contadores, escalada",
    "emocao": "Emotional Engineering: progressão emocional, identificação, alívio e tensão",
    "payoff": "Payoff Engineering: revelações, clímax, final, recompensa da promessa, reassistida",
    "visual": "Visual Storytelling: transições, mudanças visuais, o que a imagem conta que a voz não conta",
}
ELEMENTOS = ["premissa", "abertura", "lacunas_curiosidade", "sequencia_informacao", "protagonista_conflito",
             "decisoes", "escalada", "revelacoes", "progressao_emocional", "climax", "final", "transicoes",
             "mudancas_visuais", "ritmo", "narracao_dialogo", "memoraveis"]
STATUS_MEC = ("observado", "inferido", "hipotese")
CONFIANCA = ("baixa", "media", "alta")
MAX_CITACAO = 25
MAX_COPIA = 7


def preparar(bib: Biblioteca, ref_id: str) -> tuple[str, dict]:
    ref = bib.ler("referencias", ref_id)
    if not ref:
        raise KeyError(ref_id)
    if ref.get("acesso", {}).get("status") == "inacessivel":
        raise ValueError(f"{ref_id} está inacessível; não há o que analisar")
    tr = ref.get("transcricao", {})
    if tr.get("status") != "disponivel":
        raise ValueError(f"{ref_id} sem transcrição. Importe pelo tokscript (get_youtube_transcript/get_stored_video) antes.")
    cues = ler(tr)
    met = metricas(cues, valor(ref.get("duracao_s")))
    ref["metricas_transcricao"] = {**met, "calculado_em": agora()}
    bib.gravar("referencias", ref_id, ref)
    out = ref.get("outlier") or {}
    linhas = [
        f"# Pedido de engenharia reversa: {ref_id}",
        "",
        f"- Título: {valor(ref.get('titulo'))}",
        f"- Criador: {(valor(ref.get('criador')) or {}).get('nome')}",
        f"- URL: {ref['url_canonica']}",
        f"- Categoria: {ref.get('categoria')} {ref.get('subcategorias')}",
        f"- Views: {valor(ref['metricas'].get('views'))} ({ref['metricas'].get('views', {}).get('status')})",
        f"- Outlier: {out.get('classe', 'não calculado')} (confiança {out.get('confianca', '-')})",
        "",
        "## Métricas objetivas da transcrição (calculadas, não opinião)",
        "```json", json.dumps(met, ensure_ascii=False, indent=1), "```",
        "",
        "## O que entregar",
        "Um JSON com: `ref_id`, `analista`, `fontes_usadas` (\"transcricao\" e, se assistiu, \"video\"),",
        "`dimensoes` (as 7 chaves abaixo, cada uma uma lista de mecanismos), `lacunas` (dimensão -> motivo, quando",
        "não dá para observar), `elementos` (as 16 chaves abaixo) e `conversao_hipoteses` (lista).",
        "",
        "Dimensões: " + "; ".join(f"`{k}` = {v}" for k, v in DIMENSOES.items()),
        "",
        "Elementos: " + ", ".join(f"`{e}`" for e in ELEMENTOS) + " (texto, ou \"nao-observavel: motivo\").",
        "",
        "Cada mecanismo: `id`, `nome`, `descricao`, `evidencia` [{`t`: \"mm:ss\", `trecho`: citação literal de até 25 palavras,",
        "`tipo`: \"fala\" ou \"visual\"}], `por_que_funciona`, `principio_transferivel`, `status` (observado|inferido|hipotese),",
        "`confianca` (baixa|media|alta), `tags`.",
        "",
        "Regras: explique POR QUE funciona, não resuma o vídeo. Princípio transferível em palavras suas, sem trama, falas,",
        "personagens ou cenas da referência. Evidência visual só se você viu o vídeo. Nada de métrica que não está acima.",
        "Hipóteses de conversão em seguidores são sempre hipóteses (o público externo não tem dado de conversão).",
        "",
        "## Transcrição",
        "```",
    ]
    for c in cues:
        linhas.append(f"[{mmss(c['inicio'])}] {c['texto']}" if c["inicio"] is not None else c["texto"])
    linhas.append("```")
    texto = "\n".join(linhas) + "\n"
    p = bib.raiz / "pedidos" / f"{ref_id}.md"
    p.write_text(texto, encoding="utf-8")
    bib.registrar("pedido-analise", ref=ref_id)
    return str(p), met


def _t(v):
    if v is None or v == "":
        return None
    if isinstance(v, (int, float)):
        return float(v)
    return seg(str(v))


def validar(analise: dict, ref: dict) -> list[str]:
    erros: list[str] = []
    cues = ler(ref.get("transcricao", {})) if ref.get("transcricao", {}).get("status") == "disponivel" else []
    ws_trans = palavras(" ".join(c["texto"] for c in cues if not c["marcador"]))
    grams = ngramas(ws_trans, MAX_COPIA)
    viu_video = "video" in (analise.get("fontes_usadas") or [])
    if analise.get("ref_id") != ref["id"]:
        erros.append("ref_id não confere")
    dims = analise.get("dimensoes")
    if not isinstance(dims, dict):
        return erros + ["falta `dimensoes`"]
    lac = analise.get("lacunas") or {}
    ids = set()
    for d in DIMENSOES:
        mecs = dims.get(d)
        if mecs is None:
            erros.append(f"dimensão ausente: {d}")
            continue
        if not mecs and not lac.get(d):
            erros.append(f"dimensão {d} vazia sem motivo em `lacunas`")
        for m in mecs:
            nome = m.get("id") or m.get("nome") or "?"
            for k in ("id", "nome", "descricao", "por_que_funciona", "principio_transferivel", "status", "confianca"):
                if not m.get(k):
                    erros.append(f"{d}/{nome}: falta `{k}`")
            if m.get("id") in ids:
                erros.append(f"{d}/{nome}: id repetido")
            ids.add(m.get("id"))
            if m.get("status") not in STATUS_MEC:
                erros.append(f"{d}/{nome}: status inválido")
            if m.get("confianca") not in CONFIANCA:
                erros.append(f"{d}/{nome}: confiança inválida")
            if m.get("status") == "hipotese" and m.get("confianca") == "alta":
                erros.append(f"{d}/{nome}: hipótese não pode ter confiança alta")
            if len(m.get("por_que_funciona", "")) < 40:
                erros.append(f"{d}/{nome}: `por_que_funciona` raso (explique o mecanismo, não só nomeie)")
            if not m.get("tags"):
                erros.append(f"{d}/{nome}: sem tags (a busca do brief depende delas)")
            evs = m.get("evidencia") or []
            if m.get("status") in ("observado", "inferido") and not evs:
                erros.append(f"{d}/{nome}: {m.get('status')} sem evidência")
            for ev in evs:
                tr = ev.get("trecho", "")
                if len(tr.split()) > MAX_CITACAO:
                    erros.append(f"{d}/{nome}: citação com mais de {MAX_CITACAO} palavras")
                if ev.get("tipo", "fala") == "visual":
                    if not viu_video:
                        erros.append(f"{d}/{nome}: evidência visual sem ter visto o vídeo (fontes_usadas)")
                    continue
                try:
                    t = _t(ev.get("t"))
                except ValueError:
                    erros.append(f"{d}/{nome}: tempo inválido {ev.get('t')}")
                    continue
                if not trecho_existe(tr, cues, t):
                    erros.append(f"{d}/{nome}: trecho não encontrado na transcrição perto de {ev.get('t')}: \"{tr[:60]}\"")
            for campo_txt in ("principio_transferivel", "descricao"):
                if ngramas(palavras(m.get(campo_txt, "")), MAX_COPIA) & grams:
                    erros.append(f"{d}/{nome}: `{campo_txt}` copia {MAX_COPIA}+ palavras seguidas da referência")
    el = analise.get("elementos") or {}
    for e in ELEMENTOS:
        if not el.get(e):
            erros.append(f"elemento ausente: {e}")
    for h in analise.get("conversao_hipoteses", []):
        if not h.get("hipotese"):
            erros.append("hipótese de conversão sem texto")
        if h.get("confianca") == "alta":
            erros.append("hipótese de conversão não pode ter confiança alta sem dado de conversão")
    return erros


def registrar(bib: Biblioteca, analise: dict) -> list[str]:
    ref = bib.ler("referencias", analise.get("ref_id", ""))
    if not ref:
        return [f"referência não encontrada: {analise.get('ref_id')}"]
    erros = validar(analise, ref)
    if erros:
        bib.registrar("analise", ref=ref["id"], status="recusada", erros=len(erros))
        return erros
    anterior = bib.ler("analises", ref["id"])
    analise["registrado_em"] = agora()
    if anterior:
        analise["versoes_anteriores"] = anterior.get("versoes_anteriores", []) + [
            {k: anterior[k] for k in ("registrado_em", "analista") if k in anterior}]
    bib.gravar("analises", ref["id"], analise)
    bib.registrar("analise", ref=ref["id"], status="aceita",
                  mecanismos=sum(len(v) for v in analise["dimensoes"].values()))
    return []
