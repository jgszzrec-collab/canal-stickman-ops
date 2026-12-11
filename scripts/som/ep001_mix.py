"""Editor (agente 07): trilha sonora do EP001 "Posto 24h — Regra 4" (Short), só efeitos, sem música.
Gera os efeitos em código, posiciona no estéreo, mixa com a voz e grava
pipeline/public/episodios/EP001/mix.wav + pipeline/src/episodios/ep001-dados.json (tempos e legendas).
Biblioteca de efeitos copiada de curto01v2_mix.py."""
import json, os, re, numpy as np, soundfile as sf
from scipy.signal import lfilter, fftconvolve, butter, sosfilt

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
EP = os.path.join(RAIZ, "episodios", "EP001")
SR = 48000
rng = np.random.default_rng(4)
TEMPOS = json.load(open(os.path.join(EP, "audio", "timestamps.json")))

# ---------------- linha do tempo (segundos) ----------------
GAP = 0.18
voz_ini, t = {}, 0.2
for k in sorted(TEMPOS, key=int):
    voz_ini[k] = round(t, 3); t += TEMPOS[k]["duracao"] + GAP
fim_voz = t - GAP
pal = lambda k, i: voz_ini[k] + TEMPOS[k]["palavras"][min(i, len(TEMPOS[k]["palavras"]) - 1)]["inicio"]
palf = lambda k, i: voz_ini[k] + TEMPOS[k]["palavras"][min(i, len(TEMPOS[k]["palavras"]) - 1)]["fim"]
L = {
    "voz": voz_ini,
    "carro": [round(pal("1", 3), 2), round(palf("2", 6), 2)],      # chega durante a regra e para em "parou nela"
    "bico": [round(pal("3", 0), 2), round(palf("3", 5), 2)],
    "cctv": round(voz_ini["4"] - 0.05, 2),
    "grave": [round(voz_ini["4"], 2), round(voz_ini["5"] - 0.1, 2)],
    "papel": round(pal("5", 3), 2),
    "impacto": round(pal("5", 8) - 0.02, 2),                       # "letra"
}
L["fim"] = round(max(fim_voz + 0.3, L["impacto"] + 0.5), 2)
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


def motor(dur, rpm_hz=26.0):
    n = int(SR * dur); t = np.arange(n) / SR
    f = rpm_hz * (1 + 0.02 * np.sin(2 * np.pi * 0.4 * t))
    fase = np.cumsum(f) / SR
    x = sum(a * np.sin(2 * np.pi * h * fase) for h, a in [(1, 1), (2, .6), (3, .35), (4, .2), (6, .1)])
    x *= 1 + 0.25 * np.sin(2 * np.pi * fase * 0.5)
    x += 0.2 * lp(rng.standard_normal(n), 300)
    return nrm(lp(x, 900))

def chegada(dur):
    n = int(SR * dur); t = np.arange(n) / SR; u = t / dur
    pneu = bp(rng.standard_normal(n), 300, 2500) * (1 - u) ** 0.6 * 0.5
    m = motor(dur, 26 + 14 * (1 - u))
    freio = bp(rng.standard_normal(n), 2000, 5000) * np.exp(-((u - 0.88) / 0.05) ** 2) * 0.3
    return nrm((m + pneu + freio) * (0.3 + 0.7 * np.minimum(1, u * 3)))

def clique():
    n = int(SR * 0.25); x = bp(rng.standard_normal(n), 1500, 7000) * env(n, 0.0002, 0.006) + 0.6 * np.sin(2 * np.pi * 900 * np.arange(n) / SR) * env(n, 0.0005, 0.02)
    return nrm(sala(x, 0.25, 0.2))

def fluxo(dur):
    n = int(SR * dur); t = np.arange(n) / SR
    x = bp(rng.standard_normal(n), 400, 2200) * (0.8 + 0.2 * np.sin(2 * np.pi * 7 * t)) + 0.3 * np.sin(2 * np.pi * 140 * t)
    return nrm(x) * np.minimum(1, t / 0.2)

def contador(dur):
    n = int(SR * dur); x = np.zeros(n)
    for k in np.arange(0, dur, 0.085):
        i = int(k * SR); m = min(n - i, int(SR * 0.02)); x[i:i + m] += bp(rng.standard_normal(m), 3000, 8000) * np.exp(-np.arange(m) / (SR * 0.003))
    return nrm(x)

def estatica(dur):
    n = int(SR * dur); x = hp(rng.standard_normal(n), 1200) * (0.6 + 0.4 * (rng.random(n) > 0.97))
    return nrm(x) * np.exp(-np.arange(n) / (SR * dur * 0.45))

def grilos(dur):
    n = int(SR * dur); t = np.arange(n) / SR; x = np.zeros(n)
    for f0, ritmo, fase in [(4200, 2.1, 0), (4700, 1.7, 0.3), (3900, 2.6, 0.7)]:
        x += np.sin(2 * np.pi * f0 * t) * (np.sin(2 * np.pi * 28 * t) > 0.3) * (np.sin(2 * np.pi * ritmo * t + fase) > 0.55)
    return nrm(x)

def vento(dur):
    n = int(SR * dur); t = np.arange(n) / SR
    return nrm(bp(rng.standard_normal(n), 150, 900) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.13 * t + 1)))

# ---------------- mix ----------------
D = L["fim"] + 0.1
por(vento(D), 0, -30, 0.0)
por(grilos(D), 0, -38, 0.5)
por(zumbido_lampada(D), 0, -31, -0.1)                                     # fluorescente da cobertura (sempre, atravessa o loop)
c0, c1 = L["carro"]
por(chegada(c1 - c0), c0, -14, 0.6)                                        # o carro vem da direita
por(motor(D - c1), c1, -20, 0.2)                                           # motor ligado até o fim
b0, b1 = L["bico"]
por(clique(), b0 + 0.05, -9, 0.15)                                         # o bico solta do gancho
por(fluxo(D - b1), b1, -24, 0.15)
por(contador(D - b1), b1, -22, 0.1)
por(estatica(0.45), L["cctv"], -10, 0.0)                                   # corte para a câmera de segurança
g0, g1 = L["grave"]; por(grave(g1 - g0), g0, -12, 0.0)
por(riser(1.4), g1 - 1.55, -17, -0.2)                                      # para antes do papel
por(respiro(1.4), L["voz"]["5"] - 0.1, -22, 0.0)
imp, pre = impacto(); por(imp, L["impacto"] - pre, -6, 0.0)

for k, t0 in L["voz"].items():
    v, sr = sf.read(os.path.join(EP, "audio", TEMPOS[k]["arquivo"]))
    if v.ndim > 1: v = v.mean(1)
    idx = np.linspace(0, len(v) - 1, int(len(v) * SR / sr)); v = np.interp(idx, np.arange(len(v)), v)
    por(v / (np.abs(v).max() + 1e-9), t0, -3, 0.0)

# loop: os últimos 0,25 s se misturam com o começo do ambiente (sem buraco no ponto de loop)
mix /= max(1e-9, np.abs(mix).max()) / 0.89
out = os.path.join(RAIZ, "pipeline", "public", "episodios", "EP001"); os.makedirs(out, exist_ok=True)
sf.write(os.path.join(out, "mix.wav"), mix[: int(SR * L["fim"])], SR)

# legendas: texto do roteiro, tempos da transcrição
roteiro = {}
for i, bloco in enumerate(re.split(r"^## ", open(os.path.join(EP, "narracao.md"), encoding="utf-8").read(), flags=re.M)[1:], 1):
    roteiro[str(i)] = re.sub(r"\[[^\]]+\]", "", bloco.partition("\n")[2]).split()
leg = []
for k in sorted(TEMPOS, key=int):
    ws = [dict(x) for x in TEMPOS[k]["palavras"]]
    if len(roteiro.get(k, [])) == len(ws):
        for x, r in zip(ws, roteiro[k]): x["palavra"] = r
    elif roteiro.get(k):
        # contagem diferente (ex.: "parou nela" ouvido como "para o unela"): espalha as palavras do roteiro pelos tempos ouvidos
        r = roteiro[k]; ini, fim = ws[0]["inicio"], ws[-1]["fim"]
        pesos = np.cumsum([0] + [len(x) + 1 for x in r]); pesos = pesos / pesos[-1]
        ws = [{"palavra": x, "inicio": ini + (fim - ini) * pesos[j], "fim": ini + (fim - ini) * pesos[j + 1]} for j, x in enumerate(r)]
        print(f"aviso: sequência {k}: contagem diferente, legenda distribuída pelo tempo")
    for i in range(0, len(ws), 3):
        g = ws[i:i + 3]
        leg.append({"t": round(L["voz"][k] + g[0]["inicio"], 3), "ate": round(L["voz"][k] + g[-1]["fim"], 3), "texto": " ".join(x["palavra"] for x in g)})
palavras = {k: [{"p": x["palavra"], "t": round(L["voz"][k] + x["inicio"], 3)} for x in TEMPOS[k]["palavras"]] for k in TEMPOS}  # tempos ouvidos (para os cortes)
json.dump({"linha": L, "legendas": leg, "palavras": palavras}, open(os.path.join(RAIZ, "pipeline", "src", "episodios", "ep001-dados.json"), "w"), ensure_ascii=False, indent=1)
print(json.dumps(L, indent=1))
