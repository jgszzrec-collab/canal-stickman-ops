"""Campos com procedência.

Todo número ou metadado guardado pelo VIACE vem dentro de um Campo, que diz
se o valor é verificado, estimado, inferido ou indisponível. Indisponível
nunca vira zero: o valor fica None.
"""
from __future__ import annotations

import datetime as _dt
import re
from typing import Any

VERIFICADO = "verificado"   # veio de uma fonte (API, tokscript, export do Studio)
ESTIMADO = "estimado"       # aproximação declarada (ex.: média a partir de totais)
INFERIDO = "inferido"       # dedução nossa a partir de dados observados
INDISPONIVEL = "indisponivel"
STATUS = (VERIFICADO, ESTIMADO, INFERIDO, INDISPONIVEL)


def agora() -> str:
    return _dt.datetime.now(_dt.timezone.utc).replace(microsecond=0).isoformat()


def campo(valor: Any, status: str, fonte: str | None = None, obtido_em: str | None = None,
          nota: str | None = None) -> dict:
    if status not in STATUS:
        raise ValueError(f"status inválido: {status}")
    if status == INDISPONIVEL:
        valor = None
    elif valor is None:
        status = INDISPONIVEL
    if status == VERIFICADO and not fonte:
        raise ValueError("valor verificado precisa de fonte")
    c = {"valor": valor, "status": status, "fonte": fonte, "obtido_em": obtido_em or agora()}
    if nota:
        c["nota"] = nota
    return c


def indisponivel(motivo: str | None = None) -> dict:
    return campo(None, INDISPONIVEL, nota=motivo)


def numero(valor: Any) -> float | int | None:
    """Converte '1.234', '1234', 1234.0 em número. Vazio, None, '-' e 'n/a' viram None (não zero)."""
    if valor is None or isinstance(valor, bool):
        return None
    if isinstance(valor, (int, float)):
        return valor
    s = str(valor).strip().replace("\u00a0", "").replace(" ", "").rstrip("%")
    if s == "" or s.lower() in {"-", "—", "n/a", "na", "null", "none", "indisponivel"}:
        return None
    if re.fullmatch(r"\d{1,3}([.,]\d{3})+", s):        # 1.234.567 ou 1,234,567
        s = re.sub(r"[.,]", "", s)
    else:
        s = s.replace(",", ".")                      # 12,5 -> 12.5
    try:
        f = float(s)
    except ValueError:
        return None
    return int(f) if f.is_integer() else f


def valor(c: dict | None):
    """Valor de um Campo (None se ausente ou indisponível)."""
    if not c or c.get("status") == INDISPONIVEL:
        return None
    return c.get("valor")
