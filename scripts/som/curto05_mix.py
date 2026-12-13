"""Editor (agente 07): trilha do CURTO-05 "Coração na mão".
Voz = MP3 do ElevenLabs enviado pelo joao (episodios/CURTO-05/audio/narracao-elevenlabs.mp3).
Regra do joao: nunca mais de 0,20 s sem fala (toda pausa maior é encurtada). Efeitos gerados em código,
sem música, um pouco mais baixos que a voz. Grava pipeline/public/episodios/CURTO-05/mix.wav,
voz.wav (para o Rhubarb) e pipeline/src/episodios/curto05-dados.json (linha do tempo, legendas, bocas).
Uso: python3 scripts/som/curto05_mix.py [rhubarb.json]"""
import json, os, re, subprocess, sys, numpy as np, soundfile as sf
from scipy.signal import fftconvolve, butter, sosfilt

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
EP = os.path.join(RAIZ, "episodios", "CURTO-05")
MP3 = os.path.join(EP, "audio", "narracao-elevenlabs.mp3")
OUT = os.path.join(RAIZ, "pipeline", "public", "episodios", "CURTO-05"); os.makedirs(OUT, exist_ok=True)
SR = 48000
FPS = 30
rng = np.random.default_rng(5)

# ---------------- voz e cortes de pausa ----------------
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", MP3, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True).stdout
voz = np.frombuffer(raw, dtype=np.float32).astype(float)
DUR_VOZ = len(voz) / SR
_sil = subprocess.run(["ffmpeg", "-hide_banner", "-i", MP3, "-af", "silencedetect=noise=-38dB:d=0.2", "-f", "null", "-"], capture_output=True, text=True).stderr
SILENCIOS, _ini = [], None
for k, v in re.findall(r"silence_(start|end): ([0-9.]+)", _sil):
    v = float(v)
    if k == "start": _ini = v
    elif _ini is not None: SILENCIOS.append((_ini, v)); _ini = None
if _ini is not None: SILENCIOS.append((_ini, DUR_VOZ))
CORTES = []
for a, b in SILENCIOS:
    if b - a <= 0.2: continue
    if a <= 0.01: CORTES.append((0.0, b - 0.05))
    elif b >= DUR_VOZ - 0.01: CORTES.append((a + 0.1, DUR_VOZ))
    else: CORTES.append((a + 0.1, b - 0.1))
def nt(t):
    r = 0.0
    for a, b in CORTES:
        if t >= b: r += b - a
        elif t > a: r += t - a
    return t - r
PALAVRAS = json.load(open(os.path.join(EP, "audio", "palavras.json")))
for p in PALAVRAS: p["t"], p["ate"] = round(nt(p["t"]), 3), round(nt(p["ate"]), 3)
pedacos, cur = [], 0.0
for a, b in CORTES + [(DUR_VOZ, DUR_VOZ)]:
    pedacos.append(voz[int(cur * SR):int(a * SR)]); cur = b
V = np.concatenate(pedacos); V = V / (np.abs(V).max() + 1e-9)
sf.write(os.path.join(OUT, "voz.wav"), V, SR)

lim = lambda w: re.sub(r"[^\wáéíóúâêôãõàç]", "", w.lower())
def frase(inicio, n=0):
    ws = [lim(w) for w in inicio.split()]; achou = 0
    for i in range(len(PALAVRAS) - len(ws) + 1):
        if [lim(PALAVRAS[i + k]["w"]) for k in range(len(ws))] == ws:
            if achou == n: return PALAVRAS[i]["t"]
            achou += 1
    raise KeyError(inicio)
def fimde(inicio, n=0):
    ws = inicio.split(); t0 = frase(inicio, n)
    i = next(i for i, p in enumerate(PALAVRAS) if p["t"] == t0)
    return PALAVRAS[i + len(ws) - 1]["ate"]

L = {
    "homem": frase("Um homem"), "faca": frase("uma faca"), "janela": frase("pela minha janela"), "mandou": frase("e mandou"), "pais": frase("meus pais"),
    "apertei": frase("Apertei o"), "coracao": frase("coração de caneta"), "mae_desenha": frase("que minha mãe"), "um_minha": frase("um na minha"), "um_dela": frase("um na dela"),
    "agachou": frase("Ele se agachou"), "com_faca": frase("com a faca"), "gritar": frase("Fui gritar"), "dedo": frase("e ele pôs"), "labios": frase("nos lábios"),
    "tres": frase("Às três"), "luz": frase("a luz do"), "acendeu": frase("acendeu debaixo"), "enfiou": frase("Ele se enfiou"),
    "sombras": frase("Duas sombras"), "fresta": frase("na fresta", 0), "mamae": frase("e a da"), "filho": frase("\"Filho,"), "vem": frase("vem dormir"),
    "pe": frase("Pus o pé"), "agarrou": frase("e uma mão"), "tornozelo": frase("meu tornozelo", 0), "rangeu": frase("A porta rangeu"), "dedos": frase("e quatro dedos"),
    "sussurrou": frase("Ele sussurrou"), "eles": frase("\"Eles não"), "tremia": frase("A mão no"), "mostra": frase("\"Mostra a"),
    "entrou": frase("A mão entrou"), "coracao2": frase("um coração na minha"), "nenhum": frase("nenhum na dela"), "esticaram": frase("Os dedos se"),
    "cravou": frase("e o homem"), "neles": frase("neles."), "bateu": frase("Ele bateu"), "segurou": frase("e segurou"), "apagar": frase("luz apagar"),
    "manha": frase("De manhã"), "acordou": frase("minha mãe me"), "desenhado": frase("desenhado na"), "agora": frase("Agora a sua"), "chama": frase("chama da porta"),
    "janela_fechada": frase("e a sua janela"), "fechada": frase("fechada."),
}
FALAS = {"filho": (frase("\"Filho,"), fimde("\"Filho, vem dormir comigo.\"")), "eles": (frase("\"Eles não"), fimde("\"Eles não são seus pais.\"")),
         "mostra": (frase("\"Mostra a"), fimde("\"Mostra a mão primeiro, mãe.\""))}
L["fim_voz"] = round(nt(DUR_VOZ), 3)
L["impacto"] = round(PALAVRAS[-1]["ate"] + 0.1, 3)
L["fim"] = round(L["impacto"] + 0.9, 2)
N = int(SR * (L["fim"] + 0.05))
mix = np.zeros((N, 2))

def bp(x, lo, hi, o=2): return sosfilt(butter(o, [lo, hi], btype="band", fs=SR, output="sos"), x)
def lp(x, f, o=2): return sosfilt(butter(o, f, btype="low", fs=SR, output="sos"), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, btype="high", fs=SR, output="sos"), x)
def env(n, a, d): t = np.arange(n) / SR; return (1 - np.exp(-t / max(a, 1e-4))) * np.exp(-t / d)
def sala(x, dur=0.5, mix_=0.25, brilho=4000, seed=0):
    r = np.random.default_rng(seed); n = int(SR * dur); ir = r.standard_normal(n) * np.exp(-np.linspace(0, 8, n)); ir = lp(ir, brilho); ir /= np.abs(ir).sum() / 6
    y = fftconvolve(x, ir); x2 = np.pad(x, (0, len(y) - len(x))); return x2 + mix_ * y
def nrm(x): return x / (np.abs(x).max() + 1e-9)
def por(x, t0, ganho_db=0.0, pan=0.0):
    i = int(t0 * SR); x = x * 10 ** (ganho_db / 20)
    if i >= N: return
    x = x[: N - i]; a = (pan + 1) * np.pi / 4
    mix[i:i + len(x), 0] += x * np.cos(a); mix[i:i + len(x), 1] += x * np.sin(a)

# ---------------- efeitos ----------------
def ambiente(dur, grave=1.0):
    n = int(SR * dur); b = np.cumsum(rng.standard_normal(n)); b = hp(b, 20)
    return nrm(lp(nrm(b), 300 * grave) + 0.03 * hp(rng.standard_normal(n), 4000))
def vento(dur):
    n = int(SR * dur); t = np.arange(n) / SR
    am = 0.55 + 0.45 * np.sin(2 * np.pi * 0.13 * t + 1) * np.sin(2 * np.pi * 0.07 * t)
    x = bp(rng.standard_normal(n), 250, 1400) * am
    return nrm(x) * np.minimum(1, t / 0.3) * np.minimum(1, (dur - t) / 0.3)
def tique(dur, passo=1.0):  # relógio de ponteiro no corredor: o detalhe que se repete
    n = int(SR * dur); x = np.zeros(n); m = int(SR * 0.03); tt = np.arange(m) / SR
    for k, i in enumerate(range(0, n - m, int(SR * passo))):
        f = 3200 if k % 2 else 2700
        x[i:i + m] += np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.004)
    return nrm(sala(x, 0.3, 0.3, 5000))
def janela_abre():
    n = int(SR * 1.3); t = np.arange(n) / SR
    trilho = bp(rng.standard_normal(n), 600, 3500) * (np.sin(np.pi * np.clip(t / 0.9, 0, 1)) ** 2) * (0.6 + 0.4 * np.sin(2 * np.pi * 23 * t))
    rajada = bp(rng.standard_normal(n), 200, 1200) * np.sin(np.pi * t / 1.3) ** 2
    return nrm(trilho + 0.8 * rajada)
def faca_tira(dur=0.9):
    n = int(SR * dur); t = np.arange(n) / SR
    raspa = bp(rng.standard_normal(n), 3000, 11000) * np.sin(np.pi * np.clip(t / 0.5, 0, 1)) ** 2
    anel = sum(a * np.sin(2 * np.pi * f * t) for f, a in [(4200, 1), (6150, .6), (8300, .35)]) * np.exp(-np.clip(t - 0.45, 0, None) / 0.25) * (t > 0.45)
    return nrm(raspa + 0.5 * anel)
def tecido(dur=0.9):
    n = int(SR * dur); t = np.arange(n) / SR
    return nrm(bp(rng.standard_normal(n), 300, 3000) * np.sin(np.pi * t / dur) ** 1.5)
def rangido(dur=1.2, f0=210, f1=150, seed=0):  # madeira rangendo (porta, assoalho): pulsos de atrito
    r = np.random.default_rng(seed); n = int(SR * dur); t = np.arange(n) / SR
    f = f0 + (f1 - f0) * t / dur + 18 * np.sin(2 * np.pi * 3.1 * t) + 6 * r.standard_normal(n).cumsum() / np.sqrt(n)
    ph = np.cumsum(f) / SR
    puls = (np.mod(ph, 1) < 0.18).astype(float)
    x = bp(puls * (1 + 0.3 * r.standard_normal(n)), 300, 3200) * np.sin(np.pi * t / dur) ** 0.8
    return nrm(sala(x, 0.5, 0.35, 3500, seed))[:n]
def passo(seed=0):
    r = np.random.default_rng(seed); n = int(SR * 0.35); t = np.arange(n) / SR
    x = lp(r.standard_normal(n), 900) * env(n, 0.002, 0.05) + 0.6 * np.sin(2 * np.pi * 75 * t) * env(n, 0.002, 0.06)
    return nrm(sala(x, 0.4, 0.3, 2500, seed))
def shh(dur=0.9):
    n = int(SR * dur); t = np.arange(n) / SR
    return nrm(bp(rng.standard_normal(n), 2200, 7000) * np.sin(np.pi * t / dur) ** 0.7)
def inspira(dur=0.5):
    n = int(SR * dur); t = np.arange(n) / SR
    return nrm(bp(rng.standard_normal(n), 600, 4500) * (t / dur) ** 1.5 * np.minimum(1, (dur - t) / 0.03))
def clique():
    n = int(SR * 0.12); t = np.arange(n) / SR
    return nrm(sala(bp(rng.standard_normal(n), 1500, 7000) * env(n, 0.0003, 0.006) + 0.4 * np.sin(2 * np.pi * 900 * t) * env(n, 0.0005, 0.01), 0.4, 0.4))
def zumbido(dur):
    n = int(SR * dur); t = np.arange(n) / SR
    x = sum(a * np.sin(2 * np.pi * f * t) for f, a in [(120, 1), (240, .45), (360, .3), (600, .08)])
    return nrm(x + 0.05 * hp(rng.standard_normal(n), 5000)) * np.minimum(1, t / 0.05) * np.minimum(1, (dur - t) / 0.03)
def arrasta(dur=1.2):
    n = int(SR * dur); t = np.arange(n) / SR
    am = 0.5 + 0.5 * np.abs(np.sin(2 * np.pi * 2.2 * t))
    return nrm(bp(rng.standard_normal(n), 150, 1800) * am * np.sin(np.pi * t / dur))
def drone(dur, f0=40, f1=52):
    n = int(SR * dur); t = np.arange(n) / SR; u = t / dur; f = f0 + (f1 - f0) * u
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.35 * np.sin(2 * np.pi * np.cumsum(2.01 * f) / SR) + 0.12 * np.sin(2 * np.pi * np.cumsum(3.03 * f) / SR)
    x += 0.2 * bp(rng.standard_normal(n), 2500, 6000) * u ** 2
    return nrm(x) * (0.25 + 0.75 * u ** 1.5) * np.minimum(1, t / 0.6) * np.minimum(1, (dur - t) / 0.3)
def agarra():
    n = int(SR * 1.2); t = np.arange(n) / SR
    tapa = lp(rng.standard_normal(n), 1500) * env(n, 0.001, 0.04)
    ferroada = sum(np.sin(2 * np.pi * f * t) for f in (880, 932, 1245)) * env(n, 0.01, 0.5) * 0.3
    return nrm(sala(tapa + 0.6 * np.sin(2 * np.pi * 60 * t) * env(n, 0.002, 0.12) + ferroada, 0.8, 0.4))
def coracao_bate(dur, bpm=110):
    n = int(SR * dur); x = np.zeros(n); per = 60 / bpm
    m = int(SR * 0.25); tt = np.arange(m) / SR; b = np.sin(2 * np.pi * 52 * tt) * env(m, 0.004, 0.06)
    for k in np.arange(0, dur - 0.3, per):
        for d, a in [(0, 1.0), (0.17, 0.7)]:
            i = int((k + d) * SR)
            if i + m < n: x[i:i + m] += a * b
    return nrm(lp(x, 200))
def estala(dur=1.8, seed=3):  # dedos esticando: estalos de junta acelerando + rangido grave
    r = np.random.default_rng(seed); n = int(SR * dur); x = np.zeros(n); m = int(SR * 0.02)
    tt = np.arange(m) / SR
    ts = np.cumsum(0.16 * np.exp(-np.linspace(0, 2.2, 22)))
    for tk in ts:
        i = int(tk * SR)
        if i + m < n: x[i:i + m] += bp(r.standard_normal(m), 1200, 6000) * np.exp(-tt / 0.004) * (0.6 + 0.4 * r.random())
    return nrm(x + 0.3 * rangido(dur, 90, 60, seed)[:n])
def facada():
    n = int(SR * 2.2); t = np.arange(n) / SR
    golpe = lp(rng.standard_normal(n), 2500) * env(n, 0.0005, 0.03) + np.sin(2 * np.pi * (70 + 60 * np.exp(-t / 0.03)) * t) * env(n, 0.001, 0.15)
    f = 900 + 1500 * np.exp(-((t - 0.12) / 0.25) ** 2) - 500 * t   # guincho que não é de gente
    grito = (np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.5 * np.sin(2 * np.pi * np.cumsum(1.51 * f) / SR)) * env(n, 0.03, 0.55)
    grito = grito * (1 + 0.6 * np.sin(2 * np.pi * 31 * t)) + 0.4 * bp(rng.standard_normal(n), 2000, 6000) * env(n, 0.02, 0.3)
    return nrm(sala(golpe + 0.55 * grito, 1.2, 0.5))
def porta_bate():
    n = int(SR * 1.6); t = np.arange(n) / SR
    x = lp(rng.standard_normal(n), 1800) * env(n, 0.0005, 0.04) + 1.2 * np.sin(2 * np.pi * (55 + 30 * np.exp(-t / 0.04)) * t) * env(n, 0.001, 0.25)
    x += 0.3 * sum(np.sin(2 * np.pi * f * t) for f in (1900, 2700)) * env(n, 0.001, 0.08)   # trinco
    return nrm(sala(x, 1.0, 0.5, 3000))
def pancadas(dur, seed=4):  # empurrando a porta do outro lado
    r = np.random.default_rng(seed); n = int(SR * dur); x = np.zeros(n); m = int(SR * 0.4); tt = np.arange(m) / SR
    for tk in np.cumsum(0.42 + 0.2 * r.random(12)):
        i = int(tk * SR)
        if i + m < n: x[i:i + m] += (np.sin(2 * np.pi * 62 * tt) * env(m, 0.002, 0.08) + 0.4 * lp(r.standard_normal(m), 800) * env(m, 0.001, 0.03)) * (0.6 + 0.4 * r.random())
    return nrm(sala(x, 0.6, 0.4, 2500))
def passaros(dur):
    n = int(SR * dur); x = np.zeros(n)
    for k in range(int(dur * 2.2)):
        t0 = rng.random() * (dur - 0.4); m = int(SR * (0.08 + 0.08 * rng.random())); tt = np.arange(m) / SR
        f = 3000 + 1500 * rng.random() + 1200 * np.sin(2 * np.pi * (12 + 10 * rng.random()) * tt)
        i = int(t0 * SR); x[i:i + m] += np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * tt / tt[-1]) * (0.3 + 0.7 * rng.random())
    return nrm(sala(x, 0.6, 0.2, 8000))[:n] * np.minimum(1, np.arange(n) / SR / 0.4)
def riser(dur):
    n = int(SR * dur); t = np.arange(n) / SR; u = t / dur; x = np.zeros(n)
    for f in (300, 450, 675): x += np.sin(2 * np.pi * np.cumsum(f * (1 + 2.5 * u ** 2)) / SR)
    return nrm(x * 0.3 + bp(rng.standard_normal(n), 800, 6000) * u) * u ** 2
def impacto():
    pre = int(SR * 0.35); n = int(SR * 2.4); t = np.arange(n) / SR
    rev = sala(bp(rng.standard_normal(int(SR * 0.05)), 500, 6000), 0.35, 1.0)[::-1][:pre]
    trans = bp(rng.standard_normal(n), 1500, 9000) * env(n, 0.0002, 0.01)
    corpo = np.sin(2 * np.pi * (38 + 40 * np.exp(-t / 0.05)) * t) * env(n, 0.001, 0.5)
    agudo = sum(np.sin(2 * np.pi * f * t) for f in (3150, 3310, 4870)) * env(n, 0.005, 0.18) * 0.25
    return nrm(np.concatenate([nrm(rev) * 0.5, nrm(sala(trans + 1.2 * corpo + agudo, 1.4, 0.5))])), pre / SR

# ---------------- mix ----------------
NOITE_FIM = L["manha"] - 0.05
por(ambiente(NOITE_FIM), 0, -30)
por(vento(NOITE_FIM), 0, -31, -0.4)                         # janela aberta a noite toda
por(tique(NOITE_FIM, 1.0), 0.5, -33, 0.5)                   # relógio do corredor, tique-taque constante
por(janela_abre(), 0.0, -17, -0.35)
por(faca_tira(), L["faca"] - 0.05, -21, -0.2)
por(tecido(0.7), L["apertei"], -22, 0.0)
por(rangido(0.9, 190, 160, 1), L["agachou"] + 0.2, -23, 0.4)
por(inspira(0.45), L["gritar"] - 0.05, -18, 0.0)
por(shh(0.9), L["dedo"] + 0.45, -21, 0.3)
por(drone(L["luz"] - L["agachou"], 36, 42), L["agachou"], -24)
por(clique(), L["acendeu"] - 0.05, -18, 0.55)
por(zumbido(L["apagar"] + 0.35 - L["acendeu"]), L["acendeu"], -36, 0.55)  # lâmpada do corredor até apagar
por(arrasta(1.1), L["enfiou"] + 0.3, -20, -0.1)
for i in range(4): por(passo(i), L["sombras"] - 0.6 + 0.42 * i, -22 + 1.5 * i, 0.55)
por(drone(L["rangeu"] - L["sombras"], 40, 50), L["sombras"], -21)
por(tecido(0.5), L["pe"] + 0.1, -24, 0.0)
por(agarra(), L["agarrou"] + 0.45, -16, 0.0)
por(rangido(1.6, 230, 140, 7), L["rangeu"] - 0.05, -15, 0.55)
por(drone(L["esticaram"] - L["rangeu"], 42, 56), L["rangeu"], -19)
por(coracao_bate(L["entrou"] - L["tremia"] + 0.2, 118), L["tremia"] - 0.1, -17, 0.0)
por(estala(L["cravou"] - L["esticaram"] + 0.2), L["esticaram"] + 0.1, -16, 0.4)
por(facada(), L["neles"] - 0.08, -10, 0.2)
por(porta_bate(), L["bateu"] + 0.25, -10, 0.5)
por(pancadas(L["apagar"] - L["segurou"]), L["segurou"] + 0.15, -20, 0.55)
por(clique(), L["apagar"] + 0.2, -18, 0.55)
por(passaros(L["agora"] - L["manha"]), L["manha"], -27, -0.3)
por(drone(L["fim"] - L["agora"], 34, 50), L["agora"], -15)
por(tique(L["fim"] - L["agora"], 1.0), L["agora"] + 0.2, -30, 0.5)    # o mesmo relógio, agora na casa de quem assiste
por(riser(1.4), L["impacto"] - 1.45, -18, 0.0)
imp, pre = impacto(); por(imp, L["impacto"] - pre, -3, 0.0)
mix *= 10 ** (-3.5 / 20)   # efeitos um pouco mais baixos em relação à voz (pedido do joao)

v = V[:N]
# o sussurro do homem fica mais perto e seco; a "mãe" na porta ganha um pouco de corredor
eco = sala(hp(v, 400), 0.9, 1.0, 3000, 9)[: len(v)] - hp(v, 400)
masc = np.zeros(len(v))
a, b = FALAS["filho"]; i0, i1 = int((a - 0.05) * SR), int((b + 0.1) * SR); r = int(0.04 * SR)
masc[i0:i1] = 1; masc[i0:i0 + r] = np.linspace(0, 1, r); masc[i1 - r:i1] = np.linspace(1, 0, r)
v = v + 0.3 * eco * masc
mix[: len(v), 0] += v * 0.71 * 10 ** (-2 / 20); mix[: len(v), 1] += v * 0.71 * 10 ** (-2 / 20)
mix /= max(1e-9, np.abs(mix).max()) / 0.89
sf.write(os.path.join(OUT, "mix-bruto.wav"), mix, SR)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", os.path.join(OUT, "mix-bruto.wav"), "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-ar", str(SR), os.path.join(OUT, "mix.wav")], check=True)
os.remove(os.path.join(OUT, "mix-bruto.wav"))

# ---------------- bocas (só nas falas de personagem em cena) ----------------
NQ = int(round(L["fim"] * FPS)) + 1
win = int(0.045 * SR)
rms = np.array([np.sqrt(np.mean(V[max(0, int((f + 0.5) / FPS * SR) - win // 2):int((f + 0.5) / FPS * SR) + win // 2] ** 2) + 1e-12) if int((f + 0.5) / FPS * SR) < len(V) else 0.0 for f in range(NQ)])
ref = np.percentile(rms[rms > 1e-3], 95)
loc = np.array([rms[max(0, f - 21):f + 22].max() for f in range(NQ)])
rn = np.clip(rms / np.maximum(0.85 * loc, 0.45 * ref), 0, 1.2)
cues = json.load(open(sys.argv[1]))["mouthCues"] if len(sys.argv) > 1 else []
def cue(t):
    c = "X"
    for q in cues:
        if q["start"] <= t: c = q["value"]
    return c
def bocas(a, b):
    out = []
    for f in range(NQ):
        t = f / FPS + 0.035
        if not (a - 0.02 <= t <= b + 0.05): out.append("X"); continue
        c = cue(t); r = max(rn[min(NQ - 1, f + 1)], rn[f])
        if r < 0.05 and c not in "AFG": c = "X"
        if c in "BCD": c = "D" if r > 0.80 else "C" if r > 0.42 else "B"
        out.append(c)
    for f in range(1, NQ - 1):
        if out[f - 1] == out[f + 1] != out[f]: out[f] = out[f - 1]
    return "".join(out)
BOCA = {"homem": bocas(*FALAS["eles"]), "protagonista": bocas(*FALAS["mostra"])}

leg, cur = [], []
for p in PALAVRAS:
    cur.append(p)
    if len(cur) == 3 or re.search(r"[.,:!?\"]$", p["w"]):
        leg.append({"t": cur[0]["t"], "ate": cur[-1]["ate"], "texto": " ".join(c["w"] for c in cur).replace('"', "")}); cur = []
if cur: leg.append({"t": cur[0]["t"], "ate": cur[-1]["ate"], "texto": " ".join(c["w"] for c in cur).replace('"', "")})
json.dump({"linha": L, "falas": FALAS, "legendas": leg, "boca": BOCA, "vol": [round(float(x), 3) for x in rn]},
          open(os.path.join(RAIZ, "pipeline", "src", "episodios", "curto05-dados.json"), "w"), ensure_ascii=False)
print(json.dumps(L, ensure_ascii=False)); print(FALAS)
