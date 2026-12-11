from __future__ import annotations

import json
import time
import urllib.error
import urllib.request

from ..campos import INDISPONIVEL, VERIFICADO, agora, campo, indisponivel, numero
from ..urls import canonica, identificar, ref_id


class Inacessivel(Exception):
    """O vídeo ou a fonte não pôde ser lido (privado, removido, bloqueado, sem chave)."""


class FonteIndisponivel(Exception):
    """A fonte inteira está fora (sem chave, cota esgotada, plano não permite)."""


class Adaptador:
    nome = "base"

    def buscar(self, consulta: str, limite: int = 10) -> list[dict]:
        raise FonteIndisponivel(f"{self.nome} não faz busca por palavra-chave")

    def detalhes(self, url: str) -> dict:
        raise FonteIndisponivel(f"{self.nome} não lê detalhes")

    def videos_do_criador(self, criador_id: str, limite: int = 50) -> list[dict]:
        raise FonteIndisponivel(f"{self.nome} não lista vídeos do criador")


def http_json(url: str, tentativas: int = 4, espera: float = 1.0, abrir=urllib.request.urlopen) -> dict:
    """GET com nova tentativa e espera crescente em 429/5xx/erro de rede."""
    ultimo = None
    for i in range(tentativas):
        try:
            with abrir(url, timeout=30) as r:
                return json.loads(r.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            corpo = e.read().decode("utf-8", "replace") if hasattr(e, "read") else ""
            if e.code in (429, 500, 502, 503, 504):
                ultimo = e
            elif e.code == 403 and "quota" in corpo.lower():
                raise FonteIndisponivel(f"cota esgotada: {corpo[:200]}") from e
            elif e.code in (401, 403):
                raise FonteIndisponivel(f"acesso negado ({e.code}): {corpo[:200]}") from e
            elif e.code == 404:
                raise Inacessivel(f"não encontrado: {url.split('?')[0]}") from e
            else:
                raise Inacessivel(f"HTTP {e.code}: {corpo[:200]}") from e
        except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
            ultimo = e
        time.sleep(espera * (2 ** i))
    raise FonteIndisponivel(f"falhou após {tentativas} tentativas: {ultimo}")


def nova_referencia(url: str, origem: dict, categoria: str = "indefinida", subcategorias=None,
                    titulo=None, criador=None, publicado_em=None, duracao_s=None, metricas=None,
                    transcricao=None, acesso=None) -> dict:
    ident = identificar(url)
    if not ident:
        raise Inacessivel(f"URL não reconhecida: {url}")
    plat, vid = ident
    m = metricas or {}
    for k in ("views", "likes", "comentarios", "compartilhamentos"):
        m.setdefault(k, indisponivel("não fornecido pela fonte"))
    return {
        "id": ref_id(plat, vid), "plataforma": plat, "video_id": vid,
        "url": url, "url_canonica": canonica(plat, vid),
        "categoria": categoria, "subcategorias": list(subcategorias or []),
        "origem": origem,
        "titulo": titulo or indisponivel(), "criador": criador or indisponivel(),
        "publicado_em": publicado_em or indisponivel(), "duracao_s": duracao_s or indisponivel(),
        "metricas": m,
        "transcricao": transcricao or {"status": INDISPONIVEL},
        "acesso": acesso or {"status": "ok"},
        "coletado_em": agora(),
    }


def num_campo(v, fonte: str, obtido_em: str | None = None, nota_se_vazio: str = "a fonte não informou") -> dict:
    n = numero(v)
    if n is None:
        return indisponivel(nota_se_vazio)
    return campo(n, VERIFICADO, fonte, obtido_em)
