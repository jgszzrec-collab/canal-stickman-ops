"""Referências enviadas à mão pelo joao (ou por um agente).

Números só entram como verificados se vierem com fonte. Sem fonte, ou ficam
indisponíveis, ou entram como estimados se quem enviou disser que são.
"""
from __future__ import annotations

from ..campos import ESTIMADO, VERIFICADO, agora, campo, indisponivel, numero
from ..urls import identificar
from .base import Inacessivel, nova_referencia


def referencia_manual(url: str, enviado_por: str = "joao", nota: str | None = None, categoria="indefinida",
                      subcategorias=None, titulo: str | None = None, criador: str | None = None,
                      metricas: dict | None = None, fonte: str | None = None, estimado: bool = False,
                      transcricao: str | None = None) -> dict:
    if not identificar(url):
        raise Inacessivel(f"URL não reconhecida: {url}")
    t = agora()
    status = ESTIMADO if estimado else VERIFICADO
    if status == VERIFICADO and metricas and any(numero(v) is not None for v in metricas.values()) and not fonte:
        raise ValueError("métricas enviadas à mão precisam de --fonte (ou marque --estimado)")
    m = {}
    for k, v in (metricas or {}).items():
        n = numero(v)
        m[k] = campo(n, status, fonte or "informado manualmente", t) if n is not None else indisponivel()
    return nova_referencia(
        url, {"tipo": "manual", "enviado_por": enviado_por, "nota": nota}, categoria, subcategorias,
        titulo=campo(titulo, VERIFICADO, fonte or "informado manualmente", t) if titulo else indisponivel(),
        criador=campo({"id": criador, "nome": criador}, VERIFICADO, fonte or "informado manualmente", t) if criador else indisponivel(),
        metricas=m,
        transcricao={"status": "disponivel", "formato": "texto", "texto": transcricao, "fonte": fonte or "manual",
                     "obtido_em": t} if transcricao else None,
    )
