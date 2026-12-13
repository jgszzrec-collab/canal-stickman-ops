"""Teste de fala (10 s): trecho do CURTO-04 de "Eu escovava..." até "...ele sai."
Pausas encurtadas para no máximo 0,20 s. Grava voz.wav (para o rhubarb) e mix.wav (voz + ambiente baixo)."""
import os, subprocess, numpy as np, soundfile as sf
RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SR = 48000
src = os.path.join(RAIZ, "episodios", "CURTO-04", "audio", "narracao-elevenlabs.mp3")
dec = lambda f: np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True).stdout, dtype=np.float32).astype(float)
voz = dec(src)
# trechos mantidos (s, tempo original); silêncios entre eles somam 0,14 s
TRECHOS = [(2.15, 5.58), (5.77, 10.73), (11.03, 12.10)]
ABRE = 0.13   # respiro inicial curto (regra: no máximo 0,20 s sem fala); ele pisca logo no começo
fade = int(0.012 * SR)
partes = [np.zeros(int(ABRE * SR))]
for a, b in TRECHOS:
    s = voz[int(a * SR):int(b * SR)].copy()
    s[:fade] *= np.linspace(0, 1, fade); s[-fade:] *= np.linspace(1, 0, fade)
    partes.append(s)
partes.append(np.zeros(int(0.08 * SR)))
v = np.concatenate(partes)
DUR = round((ABRE + sum(b - a for a, b in TRECHOS) + 0.08) * 30) / 30
v = np.pad(v, (0, max(0, int(DUR * SR) - len(v))))[:int(DUR * SR)]
out = os.path.join(RAIZ, "pipeline", "public", "episodios", "TESTE-FALA")
sf.write(os.path.join(out, "voz.wav"), v.astype(np.float32), SR)
amb = dec(os.path.join(RAIZ, "pipeline", "public", "sfx", "ambiente.mp3"))
amb = np.resize(amb, len(v)); amb *= 0.10 / (np.abs(amb).max() + 1e-9)
mix = v + amb
mix *= 0.89 / np.abs(mix).max()
sf.write(os.path.join(out, "mix.wav"), mix.astype(np.float32), SR)
print("dur", len(v) / SR, "fim da fala", ABRE + sum(b - a for a, b in TRECHOS))
