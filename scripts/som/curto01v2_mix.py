"""Editor (agente 07): monta a trilha sonora do CURTO-01 v2 inteira em estéreo, sem música.
Gera os efeitos em código (camadas), posiciona no estéreo pela tela, mixa com a voz e
grava pipeline/public/episodios/CURTO-01-v2/mix.wav + src/episodios/curto01v2-dados.json (tempos e legendas)."""
import json, os, numpy as np, soundfile as sf
from scipy.signal import lfilter, fftconvolve, butter, sosfilt

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
EP = os.path.join(RAIZ, "episodios", "CURTO-01-v2")
SR = 48000
rng = np.random.default_rng(7)
TEMPOS = json.load(open(os.path.join(EP, "audio", "timestamps.json")))

# ---------------- linha do tempo (segundos) ----------------
GAP = 0.2
voz_ini, t = {}, 1.25
for k in sorted(TEMPOS, key=int):
    voz_ini[k] = round(t, 3); t += TEMPOS[k]["duracao"] + GAP
fim_voz = t - GAP
L = {
    "voz": voz_ini,
    "batidas_porta": [0.0, 0.45, 0.95],
    "rangido_plantado": round(voz_ini["2"] + 2.4, 2),            # armário range baixinho durante "sozinho"
    "passos": [round(voz_ini["3"] + 0.2 + i * 0.5, 2) for i in range(5)],
    "respiros": [round(voz_ini["4"] - 0.15, 2), round(voz_ini["5"] + 2.4, 2)],
    "corredor": [round(voz_ini["4"] + 0.95, 2), round(voz_ini["5"], 2)],
    "rangido_armario": round(voz_ini["6"] - 0.25, 2),
    "grave": [round(voz_ini["5"], 2), round(voz_ini["7"] - 0.15, 2)],
    "queda_silencio": round(voz_ini["7"] - 0.15, 2),
    "batidas_armario": [round(fim_voz + 0.15 + i * 0.42, 2) for i in range(3)],
}
L["impacto"] = L["batidas_armario"][2]
L["fim"] = round(L["impacto"] + 0.45, 2)
N = int(SR * (L["fim"] + 0.05))
mix = np.zeros((N, 2))

def bp(x, lo, hi, o=2): return sosfilt(butter(o, [lo, hi], btype="band", fs=SR, output="sos"), x)
def lp(x, f, o=2): return sosfilt(butter(o, f, btype="low", fs=SR, output="sos"), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, btype="high", fs=SR, output="sos"), x)
def env(n, a, d): t = np.arange(n) / SR; return (1 - np.exp(-t / max(a, 1e-4))) * np.exp(-t / d)
def sala(x, dur=0.5, mix_=0.25, brilho=4000):
    n = int(SR * dur); ir = rng.standard_normal(n) * np.exp(-np.linspace(0, 8, n)); ir = lp(ir, brilho); ir /= np.abs(ir).sum() / 6
    y = fftconvolve(x, ir); x2 = np.pad(x, (0, len(y) - len(x))); return x2 + mix_ * y
def nrm(x): return x / (np.abs(x).max() + 1e-9)
def por(x, t0, ganho_db=0.0, pan=0.0):
    """coloca mono x em t0 com pan -1 (esq) .. 1 (dir), lei de potência constante"""
    i = int(t0 * SR); x = x * 10 ** (ganho_db / 20)
    if i >= N: return
    x = x[: N - i]; a = (pan + 1) * np.pi / 4
    mix[i:i + len(x), 0] += x * np.cos(a); mix[i:i + len(x), 1] += x * np.sin(a)

# ---------------- efeitos em camadas ----------------
def batida(grave=1.0, abafada=0.0, cauda=0.45):
    n = int(SR * 0.6); t = np.arange(n) / SR
    junta = bp(rng.standard_normal(n), 1800, 5000) * env(n, 0.0003, 0.004) * 0.8       # nó do dedo
    corpo = sum(a * np.sin(2 * np.pi * f * grave * t) * np.exp(-t / d) for f, a, d in [(160, 1, .05), (245, .7, .04), (410, .4, .03), (630, .2, .02)])
    painel = 0.5 * np.sin(2 * np.pi * 88 * grave * t) * np.exp(-t / .12)                # porta inteira vibrando
    x = junta + corpo + painel
    if abafada: x = lp(x, 900 - 500 * abafada, 4) * (1 + abafada)
    return nrm(sala(x, cauda, 0.35 + 0.2 * abafada, 3000 - 1500 * abafada))

def rangido(dur=1.4, f0=260, f1=420, aspero=1.0):
    n = int(SR * dur); t = np.arange(n) / SR
    f = f0 + (f1 - f0) * (t / dur) ** 1.5 + 25 * np.sin(2 * np.pi * 3.1 * t)
    pulsos = np.zeros(n); fase = np.cumsum(f / SR)
    pulsos[np.diff(np.floor(fase), prepend=0) > 0] = 1                                 # stick-slip da madeira
    x = lfilter([1], [1, -1.6, 0.9], pulsos * (0.6 + 0.4 * rng.random(n)))
    x = bp(x, 180, 2500) + aspero * 0.15 * bp(rng.standard_normal(n), 1500, 4000)
    e = np.minimum(1, t / 0.15) * np.minimum(1, (dur - t) / 0.3)
    return nrm(sala(x * e, 0.6, 0.3))

def passo():
    n = int(SR * 0.35); x = lp(rng.standard_normal(n), 600) * env(n, 0.002, 0.03) + 0.6 * np.sin(2 * np.pi * 95 * np.arange(n) / SR) * env(n, 0.001, 0.04)
    x += 0.25 * rangido(0.25, 500, 560, 0.3)[:n] if rng.random() < 0.5 else 0
    return nrm(sala(x, 0.3, 0.2))

def respiro(dur=1.6):
    n = int(SR * dur); t = np.arange(n) / SR
    e = np.sin(np.pi * np.clip(t / (dur * 0.42), 0, 1)) ** 2 * (t < dur * 0.42) + 0.8 * np.sin(np.pi * np.clip((t - dur * 0.5) / (dur * 0.5), 0, 1)) ** 2 * (t >= dur * 0.5)
    x = bp(rng.standard_normal(n), 400, 3500) * e
    return nrm(x)

def zumbido_lampada(dur):
    n = int(SR * dur); t = np.arange(n) / SR
    x = sum(a * np.sin(2 * np.pi * f * t) for f, a in [(120, 1), (240, .5), (360, .35), (480, .2), (1080, .05)])
    falha = (np.sin(2 * np.pi * 0.7 * t) > 0.93) | (rng.random(n) < 0.00002)
    x = x * np.where(falha, 0.1, 1) + 0.3 * bp(rng.standard_normal(n), 3000, 7000) * falha
    return nrm(x)

def ambiente(dur):
    n = int(SR * dur); b = np.cumsum(rng.standard_normal(n)); b -= lfilter([0.0005], [1, -0.9995], b)
    t = np.arange(n) / SR; geladeira = 0.3 * np.sin(2 * np.pi * 60 * t) + 0.12 * np.sin(2 * np.pi * 180 * t)
    return nrm(lp(nrm(b) * 0.7 + geladeira, 400) + 0.04 * hp(rng.standard_normal(n), 4000))

def grave(dur):
    n = int(SR * dur); t = np.arange(n) / SR; u = t / dur
    f = 42 + 10 * u
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.35 * np.sin(2 * np.pi * np.cumsum(2 * f) / SR) + 0.15 * np.sin(2 * np.pi * np.cumsum(3.02 * f) / SR)
    x += 0.25 * bp(rng.standard_normal(n), 2500, 6000) * u ** 2                          # ar agudo, aparece no celular
    return nrm(x) * (0.15 + 0.85 * u ** 1.6)

def riser(dur):
    n = int(SR * dur); t = np.arange(n) / SR; u = t / dur; x = np.zeros(n)
    for f in (300, 450, 675):
        x += np.sin(2 * np.pi * np.cumsum(f * (1 + 2.5 * u ** 2)) / SR)
    x = x * 0.3 + bp(rng.standard_normal(n), 800, 6000) * u
    return nrm(x) * u ** 2

def impacto():
    """5 camadas: entrada reversa, transiente, corpo grave, agudo áspero, cauda"""
    pre = int(SR * 0.35); n = int(SR * 2.4); t = np.arange(n) / SR
    rev = sala(bp(rng.standard_normal(int(SR * 0.05)), 500, 6000), 0.35, 1.0)[::-1][:pre]
    trans = bp(rng.standard_normal(n), 1500, 9000) * env(n, 0.0002, 0.01)
    corpo = np.sin(2 * np.pi * (38 + 40 * np.exp(-t / 0.05)) * t) * env(n, 0.001, 0.45)
    agudo = sum(np.sin(2 * np.pi * f * t) for f in (3150, 3310, 4870)) * env(n, 0.005, 0.18) * 0.25 + bp(rng.standard_normal(n), 3000, 7000) * env(n, 0.002, 0.15) * 0.4
    x = trans + 1.2 * corpo + agudo
    x = sala(x, 1.4, 0.5)
    return nrm(np.concatenate([nrm(rev) * 0.5, x])), pre / SR

# ---------------- mix ----------------
por(ambiente(L["fim"] + 0.1), 0, -27)                                    # ambiente do apartamento (sempre)
for i, b in enumerate(L["batidas_porta"]):                               # 3ª batida mais baixa e abafada (se abaixando)
    por(batida(1.0 if i < 2 else 0.85, 0.0 if i < 2 else 0.45), b, -6 if i < 2 else -11, 0.25)
por(rangido(1.0, 220, 300, 0.4), L["rangido_plantado"], -24, -0.55)      # pista plantada, quase inaudível
for i, p in enumerate(L["passos"]): por(passo(), p, -15, -0.2 + 0.1 * i)
for r in L["respiros"]: por(respiro(1.5), r, -24, 0.1)
c0, c1 = L["corredor"]; por(zumbido_lampada(c1 - c0), c0, -26, 0.0)    # lâmpada do corredor no ponto de vista
g0, g1 = L["grave"]; por(grave(g1 - g0), g0, -12, 0.0)
por(riser(1.6), g1 - 1.75, -16, -0.3)                                     # para 0,15 s antes da queda
por(rangido(1.6, 180, 340, 1.0), L["rangido_armario"], -7, -0.6)          # o rangido de verdade, à esquerda
for b in L["batidas_armario"]: por(batida(0.7, 0.85, 0.3), b, -4, -0.6)   # dentro do armário: grave, abafada, esquerda
imp, pre = impacto(); por(imp, L["impacto"] - pre, -3, -0.2)

# voz (centro), já com silêncio <= 0,20 s
for k, t0 in L["voz"].items():
    v, sr = sf.read(os.path.join(EP, "audio", TEMPOS[k]["arquivo"]))
    if v.ndim > 1: v = v.mean(1)
    idx = np.linspace(0, len(v) - 1, int(len(v) * SR / sr)); v = np.interp(idx, np.arange(len(v)), v)
    por(v / (np.abs(v).max() + 1e-9), t0, -3, 0.0)

# queda de silêncio antes da frase final: tudo menos voz e ambiente some 0,15 s antes (feito pelo corte do grave/riser acima)
mix /= max(1e-9, np.abs(mix).max()) / 0.89
out = os.path.join(RAIZ, "pipeline", "public", "episodios", "CURTO-01-v2"); os.makedirs(out, exist_ok=True)
sf.write(os.path.join(out, "mix-bruto.wav"), mix, SR)

# dados para a composição: linha do tempo + legendas (até 3 palavras)
# texto das legendas vem do ROTEIRO (a transcrição só dá os tempos): evita erros como "rangiu" ou "óleo"
import re
roteiro = {}
for i, bloco in enumerate(re.split(r"^## ", open(os.path.join(EP, "narracao.md"), encoding="utf-8").read(), flags=re.M)[1:], 1):
    corpo = re.sub(r"\[[^\]]+\]", "", bloco.partition("\n")[2]).replace("...", "…")
    roteiro[str(i)] = corpo.split()
leg = []
for k in sorted(TEMPOS, key=int):
    ws = [dict(w) for w in TEMPOS[k]["palavras"]]
    if len(roteiro.get(k, [])) == len(ws):
        for w, r in zip(ws, roteiro[k]): w["palavra"] = r
    else:
        print(f"aviso: sequência {k} tem {len(ws)} palavras ouvidas e {len(roteiro.get(k, []))} no roteiro; legenda usa a transcrição")
    for i in range(0, len(ws), 3):
        g = ws[i:i + 3]
        leg.append({"t": round(L["voz"][k] + g[0]["inicio"], 3), "ate": round(L["voz"][k] + g[-1]["fim"], 3), "texto": " ".join(w["palavra"] for w in g)})
palavras = {k: [{"p": w["palavra"], "t": round(L["voz"][k] + w["inicio"], 3)} for w in TEMPOS[k]["palavras"]] for k in TEMPOS}
json.dump({"linha": L, "legendas": leg, "palavras": palavras}, open(os.path.join(RAIZ, "pipeline", "src", "episodios", "curto01v2-dados.json"), "w"), ensure_ascii=False, indent=1)
print(json.dumps(L, indent=1))
