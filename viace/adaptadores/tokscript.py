"""Importa o que o conector tokscript devolveu (transcrições, views, likes).

O tokscript é um conector do Claude (MCP), não uma API que este código chama.
O fluxo é: a sessão do agente chama a ferramenta do tokscript, salva a
resposta JSON num arquivo e roda `python -m viace importar-tokscript arquivo.json`.

Limites conhecidos (auditoria de 11/12/2026):
- Plano gratuito: 5 transcrições por dia. Listar vídeos de um perfil
  (get_youtube_user_shorts, get_tiktok_user_videos, get_instagram_user_reels)
  exige plano Pro/Premium.
- get_stored_video e get_user_library leem o que já está na biblioteca do
  tokscript sem gastar a cota de transcrição.
- O campo `publish_date` da biblioteca é a data em que o vídeo foi salvo no
  tokscript, NÃO a data de publicação. Por isso a data de publicação fica
  indisponível quando só vem esse campo.
- Instagram não expõe compartilhamentos; ficam indisponíveis.
"""
from __future__ import annotations

import json
from pathlib import Path

from ..campos import VERIFICADO, campo, indisponivel, numero
from .base import Inacessivel, nova_referencia, num_campo

FONTE = "tokscript"


def _lista(dados) -> list[dict]:
    if isinstance(dados, list):
        return dados
    for k in ("videos", "shorts", "reels", "posts", "items", "results", "data", "sample", "preview"):
        if isinstance(dados.get(k), list):
            return dados[k]
    return [dados]


def _autor(item: dict):
    a = item.get("author") or item.get("creator") or item.get("username")
    if isinstance(a, dict):
        return {"id": a.get("username") or a.get("id"), "nome": a.get("display_name") or a.get("username")}
    if a:
        return {"id": str(a), "nome": str(a)}
    return None


def normalizar_item(item: dict, origem: dict, categoria="indefinida", subcategorias=None) -> dict:
    url = item.get("source_url") or item.get("url") or item.get("video_url") or item.get("link")
    if not url:
        raise Inacessivel("item do tokscript sem URL")
    t = item.get("created_at") or item.get("updated_at")
    status = (item.get("status") or "complete").lower()
    if status == "failed":
        return nova_referencia(url, origem, categoria, subcategorias,
                               acesso={"status": "inacessivel", "erro": "tokscript marcou a extração como falha"})
    texto = item.get("transcript") or item.get("text")
    transcricao = {"status": "indisponivel"}
    if isinstance(texto, str) and texto.strip():
        transcricao = {"status": "disponivel", "formato": "vtt" if texto.lstrip().startswith("WEBVTT") else "texto",
                       "texto": texto, "fonte": FONTE, "metodo": item.get("transcription_method"), "obtido_em": t}
    autor = _autor(item)
    pub = item.get("published_at") or item.get("upload_date") or item.get("create_time")
    dur = numero(item.get("duration"))
    stats = item.get("stats") or item
    return nova_referencia(
        url, origem, categoria, subcategorias,
        titulo=campo(item.get("title"), VERIFICADO, FONTE, t) if item.get("title") else indisponivel(),
        criador=campo(autor, VERIFICADO, FONTE, t) if autor else indisponivel(),
        # 'publish_date' da biblioteca do tokscript é a data de coleta: não usamos como publicação
        publicado_em=campo(pub, VERIFICADO, FONTE, t) if pub else indisponivel(
            "tokscript não informou a data de publicação (publish_date da biblioteca é a data de coleta)"),
        duracao_s=campo(dur, VERIFICADO, FONTE, t) if dur is not None else indisponivel(),
        metricas={
            "views": num_campo(stats.get("views") or stats.get("play_count") or stats.get("view_count"), FONTE, t),
            "likes": num_campo(stats.get("likes") or stats.get("like_count") or stats.get("digg_count"), FONTE, t),
            "comentarios": num_campo(stats.get("comments") or stats.get("comment_count"), FONTE, t),
            "compartilhamentos": num_campo(stats.get("shares") or stats.get("share_count"), FONTE, t,
                                           "tokscript não informou (Instagram nunca informa)"),
        },
        transcricao=transcricao,
    )


def ler_arquivo(caminho: str | Path, origem_extra: dict | None = None, categoria="indefinida", subcategorias=None):
    """Devolve (referencias, falhas) a partir de um JSON salvo do tokscript."""
    dados = json.loads(Path(caminho).read_text(encoding="utf-8"))
    origem = {"tipo": "tokscript", "adaptador": "tokscript", "arquivo": Path(caminho).name, **(origem_extra or {})}
    refs, falhas = [], []
    for item in _lista(dados):
        try:
            refs.append(normalizar_item(item, origem, categoria, subcategorias))
        except Inacessivel as e:
            falhas.append({"item": item.get("title") or item.get("url"), "erro": str(e)})
    return refs, falhas
