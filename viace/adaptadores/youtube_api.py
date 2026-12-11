"""YouTube Data API v3 (busca automática, metadados e linha de base do canal).

Precisa da variável YOUTUBE_API_KEY (chave gratuita do Google Cloud; cota
diária padrão de 10.000 unidades: busca custa 100, listagens custam 1).
Sem a chave, a fonte é dada como indisponível, nunca simulada.
"""
from __future__ import annotations

import datetime as _dt
import os
import re
from urllib.parse import urlencode

from ..campos import VERIFICADO, agora, campo, indisponivel
from ..urls import identificar
from .base import Adaptador, FonteIndisponivel, Inacessivel, http_json, nova_referencia, num_campo

API = "https://www.googleapis.com/youtube/v3/"
FONTE = "YouTube Data API v3"


def duracao_iso(s: str | None) -> int | None:
    m = re.fullmatch(r"P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?", s or "")
    if not m or not any(m.groups()):
        return None
    d, h, mi, se = (int(x or 0) for x in m.groups())
    return d * 86400 + h * 3600 + mi * 60 + se


class YouTubeAPI(Adaptador):
    nome = "youtube_api"

    def __init__(self, chave: str | None = None, http=http_json):
        self.chave = chave or os.environ.get("YOUTUBE_API_KEY")
        self.http = http
        self.unidades = 0

    def _get(self, recurso: str, custo: int, **params) -> dict:
        if not self.chave:
            raise FonteIndisponivel("YOUTUBE_API_KEY não configurada")
        self.unidades += custo
        return self.http(API + recurso + "?" + urlencode({**params, "key": self.chave}))

    def buscar(self, consulta: str, limite: int = 10, publicado_depois_dias: int | None = 365,
               duracao: str = "short") -> list[dict]:
        params = {"part": "snippet", "q": consulta, "type": "video", "maxResults": min(limite, 50),
                  "order": "viewCount", "videoDuration": duracao}
        if publicado_depois_dias:
            desde = _dt.datetime.now(_dt.timezone.utc) - _dt.timedelta(days=publicado_depois_dias)
            params["publishedAfter"] = desde.strftime("%Y-%m-%dT%H:%M:%SZ")
        dados = self._get("search", 100, **params)
        return [{"url": f"https://www.youtube.com/watch?v={i['id']['videoId']}",
                 "titulo": i["snippet"].get("title"), "criador_id": i["snippet"].get("channelId")}
                for i in dados.get("items", []) if i.get("id", {}).get("videoId")]

    def _videos(self, ids: list[str]) -> list[dict]:
        saida = []
        for i in range(0, len(ids), 50):
            d = self._get("videos", 1, part="snippet,statistics,contentDetails", id=",".join(ids[i:i + 50]))
            saida.extend(d.get("items", []))
        return saida

    def _normalizar(self, item: dict, origem: dict, categoria="indefinida", subcategorias=None) -> dict:
        t = agora()
        sn, st, cd = item.get("snippet", {}), item.get("statistics", {}), item.get("contentDetails", {})
        dur = duracao_iso(cd.get("duration"))
        return nova_referencia(
            f"https://www.youtube.com/watch?v={item['id']}", origem, categoria, subcategorias,
            titulo=campo(sn.get("title"), VERIFICADO, FONTE, t),
            criador=campo({"id": sn.get("channelId"), "nome": sn.get("channelTitle")}, VERIFICADO, FONTE, t)
            if sn.get("channelId") else indisponivel(),
            publicado_em=campo(sn.get("publishedAt"), VERIFICADO, FONTE, t) if sn.get("publishedAt") else indisponivel(),
            duracao_s=campo(dur, VERIFICADO, FONTE, t) if dur is not None else indisponivel(),
            metricas={
                "views": num_campo(st.get("viewCount"), FONTE, t),
                # likes podem estar ocultos pelo criador: fica indisponível, não zero
                "likes": num_campo(st.get("likeCount"), FONTE, t, "likes ocultos ou não informados"),
                "comentarios": num_campo(st.get("commentCount"), FONTE, t, "comentários desativados ou não informados"),
                "compartilhamentos": indisponivel("a API pública do YouTube não expõe compartilhamentos"),
            },
        )

    def detalhes(self, url: str, origem: dict | None = None, categoria="indefinida", subcategorias=None) -> dict:
        ident = identificar(url)
        if not ident or ident[0] != "youtube":
            raise Inacessivel(f"não é URL do YouTube: {url}")
        itens = self._videos([ident[1]])
        if not itens:
            raise Inacessivel("vídeo privado, removido ou inexistente")
        return self._normalizar(itens[0], origem or {"tipo": "automatica", "adaptador": self.nome}, categoria, subcategorias)

    def criador(self, canal_id: str) -> dict:
        d = self._get("channels", 1, part="statistics,contentDetails,snippet", id=canal_id)
        if not d.get("items"):
            raise Inacessivel(f"canal não encontrado: {canal_id}")
        c, t = d["items"][0], agora()
        st = c.get("statistics", {})
        return {
            "id": canal_id, "nome": c["snippet"].get("title"),
            "seguidores": indisponivel("inscritos ocultos") if st.get("hiddenSubscriberCount")
            else num_campo(st.get("subscriberCount"), FONTE, t),
            "total_views": num_campo(st.get("viewCount"), FONTE, t),
            "total_videos": num_campo(st.get("videoCount"), FONTE, t),
            "uploads": c.get("contentDetails", {}).get("relatedPlaylists", {}).get("uploads"),
        }

    def videos_do_criador(self, canal_id: str, limite: int = 50) -> list[dict]:
        info = self.criador(canal_id)
        if not info.get("uploads"):
            raise Inacessivel("canal sem playlist de uploads")
        d = self._get("playlistItems", 1, part="contentDetails", playlistId=info["uploads"], maxResults=min(limite, 50))
        ids = [i["contentDetails"]["videoId"] for i in d.get("items", [])]
        refs = [self._normalizar(v, {"tipo": "linha-de-base", "adaptador": self.nome}) for v in self._videos(ids)]
        return refs
