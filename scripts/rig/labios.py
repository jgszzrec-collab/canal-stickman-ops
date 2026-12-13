"""Sincronia labial do teste de fala.
Entrada: pipeline/public/episodios/TESTE-FALA/voz.wav + saída JSON do Rhubarb Lip Sync (-r phonetic, serve p/ português).
Saída: pipeline/src/episodios/teste-fala-dados.json com a boca de cada quadro (30 fps), volume por quadro e legendas.
Rhubarb: https://github.com/DanielSWolf/rhubarb-lip-sync (v1.13.0). Uso:
  rhubarb -r phonetic -f json --extendedShapes GHX -o /tmp/fala.json voz.wav
  python3 scripts/rig/labios.py /tmp/fala.json"""
import json, os, sys, numpy as np, soundfile as sf
RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
FPS = 30
v, sr = sf.read(os.path.join(RAIZ, "pipeline", "public", "episodios", "TESTE-FALA", "voz.wav"))
cues = json.load(open(sys.argv[1]))["mouthCues"]
N = int(round(len(v) / sr * FPS))
win = int(0.045 * sr)
rms = np.array([np.sqrt(np.mean(v[max(0, int((f + 0.5) / FPS * sr) - win // 2):int((f + 0.5) / FPS * sr) + win // 2] ** 2) + 1e-12) for f in range(N)])
ref = np.percentile(rms[rms > 1e-3], 95)
# normaliza por frase (janela de ±0,7 s): trechos mais baixos da voz também abrem a boca
loc = np.array([rms[max(0, f - 21):f + 22].max() for f in range(N)])
rn = np.clip(rms / np.maximum(0.85 * loc, 0.45 * ref), 0, 1.2)
def cue(t):
    c = "X"
    for q in cues:
        if q["start"] <= t: c = q["value"]
    return c
boca = []
for f in range(N):
    t = f / FPS + 0.035          # boca adianta ~1 quadro em relação ao som (parece mais natural)
    c = cue(t)
    r = max(rn[min(N - 1, f + 1)], rn[f])
    if r < 0.05 and c not in "AFG": c = "X"     # silêncio: boca em repouso
    if c in "BCD":   # vogais abertas / consoantes: o quanto abre vem do volume do quadro
        c = "D" if r > 0.80 else "C" if r > 0.42 else "B"
    boca.append(c)
# tira trocas de 1 quadro só (piscadas de boca)
for f in range(1, N - 1):
    if boca[f - 1] == boca[f + 1] != boca[f]: boca[f] = boca[f - 1]
# fala: trechos e palavras no tempo do vídeo (mesmos cortes de scripts/som/teste_fala_mix.py)
pal = json.load(open(os.path.join(RAIZ, "episodios", "CURTO-04", "audio", "palavras.json")))
TRECHOS = [(2.15, 5.58), (5.77, 10.73), (11.03, 12.10)]; ABRE = 0.13
palavras, acc = [], ABRE
for a, b in TRECHOS:
    for w in pal:
        if a <= w["t"] < b: palavras.append({"w": w["w"], "t": round(w["t"] - a + acc, 3), "ate": round(min(w["ate"], b) - a + acc, 3)})
    acc += b - a
legendas, grupo = [], []
for w in palavras:
    grupo.append(w)
    if len(grupo) == 3 or w["w"][-1] in ".,:":
        legendas.append({"texto": " ".join(g["w"] for g in grupo).upper(), "t": grupo[0]["t"], "ate": grupo[-1]["ate"]}); grupo = []
if grupo: legendas.append({"texto": " ".join(g["w"] for g in grupo).upper(), "t": grupo[0]["t"], "ate": grupo[-1]["ate"]})
out = {"quadros": N, "boca": "".join(boca), "vol": [round(float(x), 3) for x in rn], "palavras": palavras, "legendas": legendas}
json.dump(out, open(os.path.join(RAIZ, "pipeline", "src", "episodios", "teste-fala-dados.json"), "w"), ensure_ascii=False)
print(N, out["boca"]); print([ (p["w"], p["t"]) for p in palavras])
