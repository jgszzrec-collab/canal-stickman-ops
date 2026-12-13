"""Editor (agente 07): trilha do CURTO-04 "O espelho".
Voz = MP3 do ElevenLabs enviado pelo joao. Abre um respiro de G s depois de "Por dentro." para as
três batidas no vidro (a narração não fala os tocs). Efeitos gerados em código, sem música.
Grava pipeline/public/episodios/CURTO-04/mix.wav e pipeline/src/episodios/curto04-dados.json."""
import json, os, re, subprocess, numpy as np, soundfile as sf
from scipy.signal import fftconvolve, butter, sosfilt

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
EP = os.path.join(RAIZ, "episodios", "CURTO-04")
SR = 48000
rng = np.random.default_rng(11)

# ---------------- voz ----------------
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(EP, "audio", "narracao-elevenlabs.mp3"), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True).stdout
voz = np.frombuffer(raw, dtype=np.float32).astype(float)
DUR_VOZ = len(voz) / SR
# Regra do joao: nunca mais de 0,20 s sem fala. Toda pausa da narração maior que isso é encurtada para 0,20 s
# (0,10 s de cada lado da fala). O único respiro maior é o das três batidas no vidro, preenchido pelo som delas.
_sil = subprocess.run(["ffmpeg", "-hide_banner", "-i", os.path.join(EP, "audio", "narracao-elevenlabs.mp3"), "-af", "silencedetect=noise=-38dB:d=0.2", "-f", "null", "-"], capture_output=True, text=True).stderr
_ev = [(k, float(v)) for k, v in re.findall(r"silence_(start|end): ([0-9.]+)", _sil)]
SILENCIOS, _ini = [], None
for k, v in _ev:
    if k == "start": _ini = v
    elif _ini is not None: SILENCIOS.append((_ini, v)); _ini = None
if _ini is not None: SILENCIOS.append((_ini, DUR_VOZ))
CORTES = []                       # trechos removidos da voz original
for a, b in SILENCIOS:
    if b - a <= 0.2: continue
    if a <= 0.01: CORTES.append((0.0, b - 0.05))            # começo: entra a fala já em 0,05 s
    elif b >= DUR_VOZ - 0.01: CORTES.append((a + 0.1, DUR_VOZ))
    else: CORTES.append((a + 0.1, b - 0.1))
CORTE = next(a for a, b in CORTES if a <= 19.75 <= b)   # pausa depois de "Por dentro." (fala acaba em ~19,6): entram as batidas
G = 1.05                          # batidas em +0,08, +0,43 e +0,78 s; a cauda da última cobre até a voz voltar
def comp(t):
    r = 0.0
    for a, b in CORTES:
        if t >= b: r += b - a
        elif t > a: r += t - a
    return t - r
nt = lambda t: comp(t) + (G if t >= CORTE else 0.0)   # tempo original -> tempo do vídeo
PALAVRAS = json.load(open(os.path.join(EP, "audio", "palavras.json")))
for p in PALAVRAS: p["t"], p["ate"] = round(nt(p["t"]), 3), round(nt(p["ate"]), 3)

def frase(inicio):  # tempo de início da 1ª palavra que bate com o texto
    ws = inicio.split()
    for i in range(len(PALAVRAS)):
        if [re.sub(r"\W", "", PALAVRAS[i + k]["w"].lower()) for k in range(len(ws)) if i + k < len(PALAVRAS)] == [re.sub(r"\W", "", w.lower()) for w in ws]:
            return PALAVRAS[i]["t"]
    raise KeyError(inicio)

L = {
    "parou": frase("parou de escovar"), "avo": frase("Minha avó"), "olhos_dele": frase("não olha nos"), "sai": frase("É assim"),
    "baixei": frase("Baixei a"), "pia": frase("Fiquei encarando"), "canto": frase("No canto"), "mao": frase("a mão dele"),
    "vidro": frase("no vidro."), "por_dentro": frase("Por dentro."),
    "tocs": [round(comp(CORTE) + 0.08 + i * 0.35, 3) for i in range(3)],
    "entao": frase("Então, do"), "voz_chorou": frase("a minha própria"), "me_ajuda": frase("\"Me ajuda."), "trocou": frase("Ele me trocou"),
    "eu_sou": frase("Eu sou você"), "ontem": frase("Ontem, nesse"), "acordei": frase("Acordei no"), "olha": frase("\"Olha pra"),
    "so_uma": frase("Só uma"), "fechei": frase("Fechei os"), "sala": frase("Na sala,"), "cobri": frase("cobri o"),
    "virei": frase("Virei o"), "cortina": frase("Fechei a cortina"), "sentei": frase("Sentei no"), "frente": frase("Na minha frente,"),
    "tv": frase("a TV desligada."), "tela": frase("Na tela preta,"), "sentado": frase("eu estava sentado"), "de_pe": frase("O meu reflexo estava"),
    "olhando": frase("Olhando nos"),
}
L["fim_voz"] = round(nt(DUR_VOZ), 3)
L["impacto"] = round(PALAVRAS[-1]["ate"] + 0.05, 3)
L["fim"] = round(L["impacto"] + 0.85, 2)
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
def toc_vidro(forca=1.0, seed=0):
    """nó do dedo no vidro do espelho: estalo seco + parciais agudas do vidro + baque grave da moldura + cauda de banheiro"""
    r = np.random.default_rng(seed); n = int(SR * 0.9); t = np.arange(n) / SR
    junta = bp(r.standard_normal(n), 2500, 9000) * env(n, 0.0002, 0.003)
    vidro = sum(a * np.sin(2 * np.pi * f * (1 + 0.01 * r.standard_normal()) * t + r.random() * 6) * np.exp(-t / d)
                for f, a, d in [(1870, 1, .045), (2930, .7, .03), (4410, .45, .02), (6120, .25, .012), (1190, .5, .06)])
    moldura = 0.9 * np.sin(2 * np.pi * 140 * t) * np.exp(-t / .035) + 0.5 * np.sin(2 * np.pi * 310 * t) * np.exp(-t / .025)
    x = forca * (0.9 * junta + 0.55 * vidro + moldura)
    return nrm(sala(x, 0.8, 0.45, 6000, seed + 3))

def gota():
    n = int(SR * 0.25); t = np.arange(n) / SR
    f = 900 + 1400 * np.exp(-t / 0.012)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.001, 0.035)
    return nrm(sala(x, 0.5, 0.5, 5000))

def zumbido(dur):
    n = int(SR * dur); t = np.arange(n) / SR
    x = sum(a * np.sin(2 * np.pi * f * t) for f, a in [(120, 1), (240, .45), (360, .3), (600, .08)])
    return nrm(x + 0.05 * hp(rng.standard_normal(n), 5000))

def ambiente(dur, grave=1.0):
    n = int(SR * dur); b = np.cumsum(rng.standard_normal(n)); b = hp(b, 20)
    return nrm(lp(nrm(b), 350 * grave) + 0.03 * hp(rng.standard_normal(n), 4000))

def drone(dur, f0=40, f1=52):
    n = int(SR * dur); t = np.arange(n) / SR; u = t / dur; f = f0 + (f1 - f0) * u
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.35 * np.sin(2 * np.pi * np.cumsum(2.01 * f) / SR) + 0.12 * np.sin(2 * np.pi * np.cumsum(3.03 * f) / SR)
    x += 0.2 * bp(rng.standard_normal(n), 2500, 6000) * u ** 2
    return nrm(x) * (0.2 + 0.8 * u ** 1.5) * np.minimum(1, t / 0.6)

def respiro(dur=1.6):
    n = int(SR * dur); t = np.arange(n) / SR
    e = np.sin(np.pi * np.clip(t / (dur * 0.42), 0, 1)) ** 2 * (t < dur * 0.42) + 0.8 * np.sin(np.pi * np.clip((t - dur * 0.5) / (dur * 0.5), 0, 1)) ** 2 * (t >= dur * 0.5)
    return nrm(bp(rng.standard_normal(n), 400, 3500) * e)

def escova(dur):
    n = int(SR * dur); t = np.arange(n) / SR
    am = 0.5 + 0.5 * np.sin(2 * np.pi * 4.2 * t) ** 2
    return nrm(bp(rng.standard_normal(n), 2500, 8000) * am * np.minimum(1, (dur - t) / 0.05))

def tecido(dur=0.9):
    n = int(SR * dur); t = np.arange(n) / SR
    return nrm(bp(rng.standard_normal(n), 300, 3000) * np.sin(np.pi * t / dur) ** 1.5)

def baque_madeira():
    n = int(SR * 0.4); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * 180 * t) * np.exp(-t / 0.04) + 0.5 * bp(rng.standard_normal(n), 400, 3000) * env(n, 0.0005, 0.01)
    return nrm(sala(x, 0.4, 0.3))

def argolas(dur=0.8):
    n = int(SR * dur); x = np.zeros(n)
    for k in range(9):
        i = int(k / 9 * n * 0.9); m = int(SR * 0.05); tt = np.arange(m) / SR
        x[i:i + m] += np.sin(2 * np.pi * (2200 + 300 * rng.random()) * tt) * np.exp(-tt / 0.01) * 0.5
    return nrm(x + 0.4 * tecido(dur))

def sofa():
    n = int(SR * 0.7); t = np.arange(n) / SR
    return nrm(lp(rng.standard_normal(n), 500) * np.exp(-t / 0.15) + 0.3 * np.sin(2 * np.pi * 70 * t) * np.exp(-t / 0.08))

def riser(dur):
    n = int(SR * dur); t = np.arange(n) / SR; u = t / dur; x = np.zeros(n)
    for f in (300, 450, 675):
        x += np.sin(2 * np.pi * np.cumsum(f * (1 + 2.5 * u ** 2)) / SR)
    return nrm(x * 0.3 + bp(rng.standard_normal(n), 800, 6000) * u) * u ** 2

def impacto():
    pre = int(SR * 0.35); n = int(SR * 2.4); t = np.arange(n) / SR
    rev = sala(bp(rng.standard_normal(int(SR * 0.05)), 500, 6000), 0.35, 1.0)[::-1][:pre]
    trans = bp(rng.standard_normal(n), 1500, 9000) * env(n, 0.0002, 0.01)
    corpo = np.sin(2 * np.pi * (38 + 40 * np.exp(-t / 0.05)) * t) * env(n, 0.001, 0.5)
    agudo = sum(np.sin(2 * np.pi * f * t) for f in (3150, 3310, 4870)) * env(n, 0.005, 0.18) * 0.25
    return nrm(np.concatenate([nrm(rev) * 0.5, nrm(sala(trans + 1.2 * corpo + agudo, 1.4, 0.5))])), pre / SR

# ---------------- mix ----------------
BANHEIRO_FIM = L["sala"] - 0.05
por(ambiente(BANHEIRO_FIM), 0, -30)
por(zumbido(BANHEIRO_FIM), 0, -34, 0.1)                                     # lâmpada do banheiro
por(escova(L["parou"] + 0.35), 0.0, -24, 0.15)                              # ele escovando até o reflexo parar
for g in np.arange(1.4, BANHEIRO_FIM, 2.35): por(gota(), g, -25, -0.35)    # torneira pingando (detalhe que se repete)
for i, t0 in enumerate(L["tocs"]): por(toc_vidro(1.0 + 0.08 * i, seed=i), t0, -3 + i, 0.0)   # TOC. TOC. TOC.
por(drone(L["tocs"][0] - L["canto"]), L["canto"], -18)
por(respiro(1.4), L["baixei"] - 0.2, -24, 0.0)
por(drone(BANHEIRO_FIM - L["entao"] + 0.3, 36, 44), L["entao"], -20)
por(respiro(1.8), L["fechei"] + 0.6, -22, 0.0)
# sala
por(ambiente(L["fim"] - L["sala"], 0.7), L["sala"], -31)
por(tecido(1.0), L["cobri"] + 0.2, -16, -0.3)
por(baque_madeira(), L["virei"] + 0.45, -16, 0.4)
por(argolas(0.8), L["cortina"] + 0.3, -18, 0.5)
por(sofa(), L["sentei"] + 0.1, -14, 0.0)
por(respiro(2.0), L["sentei"] + 0.9, -20, 0.0)
por(drone(L["olhando"] - L["frente"], 38, 55), L["frente"], -14)
por(riser(1.5), L["impacto"] - 1.55, -17, 0.0)
imp, pre = impacto(); por(imp, L["impacto"] - pre, -2, 0.0)

# efeitos um pouco mais baixos em relação à voz (pedido do joao após a v1)
mix *= 10 ** (-3.5 / 20)

# voz no centro, com o respiro dos tocs aberto; falas do espelho ganham reverberação de vidro
pedacos, cur = [], 0.0
for a, b in CORTES + [(DUR_VOZ, DUR_VOZ)]:
    if cur < CORTE <= a:
        pedacos += [voz[int(cur * SR):int(CORTE * SR)], np.zeros(int(G * SR))]; cur = CORTE
    pedacos.append(voz[int(cur * SR):int(a * SR)]); cur = b
v = np.concatenate(pedacos)
v = v / (np.abs(v).max() + 1e-9)
sf.write(os.path.join(EP, "audio", "voz-editada.wav"), v, SR)   # voz já com as pausas cortadas (conferência)
eco = sala(hp(v, 500), 1.1, 1.0, 5000, 9)[: len(v)] - hp(v, 500)
masc = np.zeros(len(v))
for a, b in [(L["me_ajuda"] - 0.1, L["ontem"] - 0.25), (L["olha"] - 0.1, L["fechei"] - 0.2)]:
    i0, i1 = int(a * SR), int(b * SR); r = int(0.05 * SR)
    masc[i0:i1] = 1; masc[i0:i0 + r] = np.linspace(0, 1, r); masc[i1 - r:i1] = np.linspace(1, 0, r)
v = v + 0.35 * eco * masc
v = v[:N]
mix[: len(v), 0] += v * 0.71 * 10 ** (-2 / 20); mix[: len(v), 1] += v * 0.71 * 10 ** (-2 / 20)

mix /= max(1e-9, np.abs(mix).max()) / 0.89
out = os.path.join(RAIZ, "pipeline", "public", "episodios", "CURTO-04"); os.makedirs(out, exist_ok=True)
sf.write(os.path.join(out, "mix-bruto.wav"), mix, SR)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", os.path.join(out, "mix-bruto.wav"), "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-ar", str(SR), os.path.join(out, "mix.wav")], check=True)

# legendas de até 3 palavras, quebrando na pontuação
leg, cur = [], []
for p in PALAVRAS:
    cur.append(p)
    if len(cur) == 3 or re.search(r"[.,:!?\"]$", p["w"]):
        leg.append({"t": cur[0]["t"], "ate": cur[-1]["ate"], "texto": " ".join(c["w"] for c in cur).replace('"', "")}); cur = []
if cur: leg.append({"t": cur[0]["t"], "ate": cur[-1]["ate"], "texto": " ".join(c["w"] for c in cur)})
for i, t0 in enumerate(L["tocs"]):
    leg.append({"t": t0, "ate": t0 + 0.45, "texto": "TOC."})
leg.sort(key=lambda l: l["t"])
json.dump({"linha": L, "legendas": leg}, open(os.path.join(RAIZ, "pipeline", "src", "episodios", "curto04-dados.json"), "w"), ensure_ascii=False, indent=1)
print(json.dumps(L, ensure_ascii=False))
