"""Identificação de vídeos por URL (base da detecção de duplicatas)."""
from __future__ import annotations

import re
from urllib.parse import parse_qs, urlparse

_YT_ID = r"[A-Za-z0-9_-]{11}"


def identificar(url: str) -> tuple[str, str] | None:
    """Devolve (plataforma, id_do_video) ou None se a URL não for reconhecida.

    Formatos diferentes do mesmo vídeo (watch?v=, youtu.be, /shorts/, m.youtube,
    parâmetros de rastreio) dão o mesmo par, o que evita duplicatas.
    """
    if not url:
        return None
    u = url.strip()
    if not re.match(r"^https?://", u):
        u = "https://" + u
    p = urlparse(u)
    host = (p.hostname or "").lower().removeprefix("www.").removeprefix("m.")
    path = p.path.rstrip("/")
    if host in {"youtube.com", "music.youtube.com", "youtube-nocookie.com"}:
        q = parse_qs(p.query)
        if "v" in q and re.fullmatch(_YT_ID, q["v"][0]):
            return "youtube", q["v"][0]
        m = re.match(rf"^/(?:shorts|embed|live|v)/({_YT_ID})$", path)
        if m:
            return "youtube", m.group(1)
    if host == "youtu.be":
        m = re.match(rf"^/({_YT_ID})$", path)
        if m:
            return "youtube", m.group(1)
    if host.endswith("tiktok.com"):
        m = re.search(r"/(?:video|photo)/(\d{8,25})", path)
        if m:
            return "tiktok", m.group(1)
    if host.endswith("instagram.com"):
        m = re.match(r"^/(?:[^/]+/)?(?:reel|reels|p|tv)/([A-Za-z0-9_-]{5,})$", path)
        if m:
            return "instagram", m.group(1)
    return None


def canonica(plataforma: str, video_id: str) -> str:
    if plataforma == "youtube":
        return f"https://www.youtube.com/watch?v={video_id}"
    if plataforma == "tiktok":
        return f"https://www.tiktok.com/video/{video_id}"
    if plataforma == "instagram":
        return f"https://www.instagram.com/reel/{video_id}/"
    raise ValueError(plataforma)


def ref_id(plataforma: str, video_id: str) -> str:
    return f"{plataforma}-{video_id}"


def slug(texto: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", (texto or "").lower()).strip("-")
    return s or "sem-nome"
