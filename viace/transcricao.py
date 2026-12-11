"""Leitura de transcrições (WEBVTT ou texto) e métricas objetivas de narrativa.

Tudo aqui é contagem, sem opinião: palavras por minuto, pausas, linhas curtas
isoladas (candidatas a revelação), contadores (passo/regra/parte N), eco entre
abertura e final (callback/loop) e pessoa da narração.
"""
from __future__ import annotations

import re
import unicodedata

MARCADOR = re.compile(r"^\[(music|música|musica|applause|aplausos|laughter|risos|risadas|\w+)\]$", re.I)
TEMPO = re.compile(r"(\d{1,2}:)?(\d{1,2}):(\d{2})(?:[.,](\d{1,3}))?")


def seg(t: str) -> float:
    m = TEMPO.fullmatch(t.strip())
    if not m:
        raise ValueError(t)
    h = int((m.group(1) or "0:")[:-1])
    return h * 3600 + int(m.group(2)) * 60 + int(m.group(3)) + int((m.group(4) or "0").ljust(3, "0")) / 1000


def mmss(s: float) -> str:
    return f"{int(s // 60):02d}:{int(s % 60):02d}"


def ler_vtt(texto: str) -> list[dict]:
    cues, bloco = [], []
    for linha in texto.splitlines() + [""]:
        if linha.strip():
            bloco.append(linha.strip())
            continue
        if bloco:
            for i, l in enumerate(bloco):
                if "-->" in l:
                    a, b = [x.strip().split(" ")[0] for x in l.split("-->")]
                    txt = " ".join(bloco[i + 1:]).strip()
                    txt = re.sub(r"<[^>]+>", "", txt)
                    if txt:
                        cues.append({"inicio": seg(a), "fim": seg(b), "texto": txt,
                                     "marcador": bool(MARCADOR.match(txt))})
                    break
            bloco = []
    cues.sort(key=lambda c: c["inicio"])
    return cues


def ler(transcricao: dict) -> list[dict]:
    if transcricao.get("formato") == "vtt":
        return ler_vtt(transcricao["texto"])
    # texto corrido: sem tempos, uma "cue" por frase com tempo desconhecido
    frases = [f.strip() for f in re.split(r"(?<=[.!?])\s+|\n+", transcricao.get("texto", "")) if f.strip()]
    return [{"inicio": None, "fim": None, "texto": f, "marcador": False} for f in frases]


def normalizar(s: str) -> str:
    s = unicodedata.normalize("NFKD", s.lower())
    s = "".join(c for c in s if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9 ]+", " ", s)


def palavras(s: str) -> list[str]:
    return normalizar(s).split()


def ngramas(ws: list[str], n: int) -> set[tuple]:
    return {tuple(ws[i:i + n]) for i in range(len(ws) - n + 1)}


PRIMEIRA = {"i", "me", "my", "mine", "we", "our", "eu", "meu", "minha", "nos", "nosso", "comigo"}
TERCEIRA = {"he", "she", "his", "her", "they", "them", "ele", "ela", "dele", "dela", "eles", "elas"}
SEGUNDA = {"you", "your", "voce", "seu", "sua", "te", "tu"}
CONTADOR = re.compile(r"\b(step|passo|regra|rule|part|parte|chapter|capitulo|day|dia|episode|episodio|ep)\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten|um|dois|tres|quatro|cinco|seis|sete|oito|nove|dez)\b")


def metricas(cues: list[dict], duracao_video: float | None = None) -> dict:
    """Se a duração do vídeo for conhecida, as posições (%) usam ela; senão, o fim da última legenda."""
    fala = [c for c in cues if not c["marcador"]]
    todas = " ".join(c["texto"] for c in fala)
    ws = palavras(todas)
    com_tempo = all(c["inicio"] is not None for c in cues) and cues
    out: dict = {"n_palavras": len(ws), "com_tempos": bool(com_tempo)}
    pess = {"primeira": sum(w in PRIMEIRA for w in ws), "segunda": sum(w in SEGUNDA for w in ws),
            "terceira": sum(w in TERCEIRA for w in ws)}
    out["pessoa_dominante"] = max(pess, key=pess.get) if any(pess.values()) else "indefinida"
    out["pronomes"] = pess
    out["contadores"] = []
    # eco abertura x final (callback / loop)
    n = max(len(ws) // 7, 8)
    ab, fi = ws[:n], ws[-n:]
    comum = None
    for k in range(8, 3, -1):
        inter = ngramas(ab, k) & ngramas(fi, k)
        if inter:
            comum = " ".join(sorted(inter)[0])
            break
    out["eco_abertura_final"] = {"maior_trecho_repetido": comum, "tamanho": len(comum.split()) if comum else 0}
    if not com_tempo:
        out["aviso"] = "transcrição sem tempos: métricas de ritmo indisponíveis"
        return out
    fim_leg = max(c["fim"] for c in cues)
    dur = float(duracao_video) if duracao_video and duracao_video >= fim_leg else fim_leg
    out["fim_da_transcricao_s"] = round(fim_leg, 1)
    out["duracao_base_s"] = round(dur, 1)
    out["duracao_base_fonte"] = "duração do vídeo" if dur != fim_leg else "fim da última legenda"
    inicio = fala[0]["inicio"] if fala else None
    out["inicio_da_fala_s"] = round(inicio, 2) if inicio is not None else None
    out["ppm"] = round(len(ws) / (dur / 60), 1) if dur else None
    # densidade por décimo do vídeo
    dec = [0] * 10
    for c in fala:
        i = min(int(c["inicio"] / dur * 10), 9)
        dec[i] += len(palavras(c["texto"]))
    out["palavras_por_decimo"] = dec
    out["abertura_10s"] = " ".join(c["texto"] for c in fala if c["inicio"] < (inicio or 0) + 10)
    out["fecho_10s"] = " ".join(c["texto"] for c in fala if c["inicio"] > dur - 15)
    # pausas (sem fala) >= 1.5 s
    pausas, fim_ant = [], None
    for c in fala:
        if fim_ant is not None and c["inicio"] - fim_ant >= 1.5:
            pausas.append({"de": mmss(fim_ant), "ate": mmss(c["inicio"]), "s": round(c["inicio"] - fim_ant, 1),
                           "posicao_pct": round(fim_ant / dur * 100)})
        fim_ant = max(fim_ant or 0, c["fim"])
    out["pausas"] = sorted(pausas, key=lambda p: -p["s"])[:8]
    marc = sum(c["fim"] - c["inicio"] for c in cues if c["marcador"])
    out["trilha_ou_efeito_pct"] = round(min(marc / dur, 1) * 100) if dur else None
    # linhas curtas isoladas por pausa: candidatas a revelação/batida
    iso = []
    for i, c in enumerate(fala):
        nwords = len(palavras(c["texto"]))
        antes = c["inicio"] - fala[i - 1]["fim"] if i else 0
        depois = fala[i + 1]["inicio"] - c["fim"] if i + 1 < len(fala) else 0
        if nwords <= 6 and max(antes, depois) >= 2.0:
            iso.append({"t": mmss(c["inicio"]), "posicao_pct": round(c["inicio"] / dur * 100), "texto": c["texto"],
                        "pausa_s": round(max(antes, depois), 1)})
    out["linhas_isoladas"] = iso[:12]
    for c in fala:
        for m in CONTADOR.finditer(normalizar(c["texto"])):
            out["contadores"].append({"t": mmss(c["inicio"]), "marcador": m.group(0)})
    return out


def trecho_existe(trecho: str, cues: list[dict], t: float | None, janela: float = 20.0) -> bool:
    """O trecho citado está na transcrição (perto do tempo indicado, se houver)?"""
    alvo = palavras(trecho)
    if not alvo:
        return False
    if t is None or not cues or cues[0]["inicio"] is None:
        texto = palavras(" ".join(c["texto"] for c in cues))
    else:
        texto = palavras(" ".join(c["texto"] for c in cues if abs(c["inicio"] - t) <= janela))
    s, a = " ".join(texto), " ".join(alvo)
    return a in s
