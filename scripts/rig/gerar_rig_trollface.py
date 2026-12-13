"""Rig de fala do protagonista (trollface inexpressivo, rostos/09.png).
Gera camadas PNG do mesmo tamanho, para empilhar no Remotion:
  base.png            rosto sem olhos e sem boca
  olho-0..4.png       olhos: 0 aberto ... 4 fechado (pálpebra desce: o desenho original é achatado)
  boca-X/A..H.png     bocas no padrão Preston Blair / Rhubarb Lip Sync
Tudo em 3x (1494 x 1179) para não borrar em close."""
import os, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SRC = os.path.join(RAIZ, "pipeline", "public", "rostos", "09.png")
OUT = os.path.join(RAIZ, "pipeline", "public", "rig-fala")
S = 3
orig = Image.open(SRC).convert("RGBA")
W0, H0 = orig.size

def nitido(im):
    """amplia 3x e recupera o traço duro de desenho (curva de contraste na luminância e no alfa)"""
    big = im.resize((W0 * S, H0 * S), Image.LANCZOS)
    a = np.asarray(big).astype(float)
    lum = a[..., :3].mean(axis=2)
    lum = np.clip((lum - 70) * 255 / (190 - 70), 0, 255)
    al = np.clip((a[..., 3] - 60) * 255 / (200 - 60), 0, 255)
    o = np.dstack([lum, lum, lum, al]).astype(np.uint8)
    return Image.fromarray(o, "RGBA")

full = nitido(orig)
BR = (255, 255, 255, 255)

# ---- regiões (coordenadas do PNG original 498x393) ----
OLHOS = [  # (cx, cy, rx, ry) elipse que cobre cada olho; eixo onde a pálpebra fecha (fração da altura, de cima)
    dict(cx=208, cy=101, rx=60, ry=25, fecha=0.62),
    dict(cx=356, cy=107, rx=58, ry=19, fecha=0.60),
]
BOCA_APAGA = [(146, 262), (150, 252), (300, 236), (452, 232), (455, 252), (380, 284), (276, 288), (150, 280)]
L_CANTO, R_CANTO = (152, 268), (447, 244)   # cantos da boca original

def elipse_mask(cx, cy, rx, ry, pad=0):
    m = Image.new("L", full.size, 0)
    ImageDraw.Draw(m).ellipse([(cx - rx - pad) * S, (cy - ry - pad) * S, (cx + rx + pad) * S, (cy + ry + pad) * S], fill=255)
    return m

# ---- base: apaga olhos e boca ----
base = full.copy()
d = ImageDraw.Draw(base)
from scipy import ndimage
_esc = (np.asarray(full)[..., :3].mean(axis=2) < 140) & (np.asarray(full)[..., 3] > 128)
_esc = ndimage.binary_dilation(_esc, iterations=2)
_rot, _ = ndimage.label(_esc)
OLHO_MASK = []
for o in OLHOS:
    el = np.asarray(elipse_mask(o["cx"], o["cy"], o["rx"], o["ry"], 2)) > 0
    ids = np.unique(_rot[(np.asarray(elipse_mask(o["cx"], o["cy"], o["rx"] * 0.5, o["ry"] * 0.5)) > 0) & _esc])
    ids = ids[ids > 0]
    m = np.isin(_rot, ids) & el
    m = ndimage.binary_dilation(m, iterations=2) & el
    OLHO_MASK.append(Image.fromarray((m * 255).astype(np.uint8), "L"))
    base.paste(Image.new("RGBA", full.size, BR), (0, 0), OLHO_MASK[-1])
d.polygon([(x * S, y * S) for x, y in BOCA_APAGA], fill=BR)
base.save(os.path.join(OUT, "base.png"))

# ---- olhos ----
N_OLHO = 5
for k in range(N_OLHO):
    c = k / (N_OLHO - 1)            # 0 aberto, 1 fechado
    lay = Image.new("RGBA", full.size, (0, 0, 0, 0))
    for o in OLHOS:
        m = OLHO_MASK[OLHOS.index(o)]
        x0, y0 = (o["cx"] - o["rx"]) * S, (o["cy"] - o["ry"]) * S
        x1, y1 = (o["cx"] + o["rx"]) * S, (o["cy"] + o["ry"]) * S
        crop = Image.new("RGBA", full.size, (0, 0, 0, 0)); crop.paste(full, (0, 0), m)
        crop = crop.crop((x0, y0, x1, y1))
        h = y1 - y0
        nh = max(int(h * (1 - c)), int(9 * S))
        if c > 0:
            # a pálpebra cobre de cima pra baixo: fundo branco (pele) + olho achatado em volta da linha onde fecha
            sq = crop.resize((x1 - x0, nh), Image.LANCZOS)
            if nh <= int(9 * S) + 2:   # fechado: vira uma linha grossa curva (pálpebra fechada)
                sq = Image.new("RGBA", (x1 - x0, int(16 * S)), (0, 0, 0, 0))
                dd = ImageDraw.Draw(sq)
                w = x1 - x0
                # pálpebra fechada: traço grosso no meio e fino nas pontas, curvado pra baixo
                top_, bot_ = [], []
                for i in range(41):
                    q = i / 40; xx = w * (0.08 + 0.84 * q); yy = 4.5 * S + 5 * S * math.sin(math.pi * q)
                    th = (2 + 7 * math.sin(math.pi * q) ** 0.7) * S / 2
                    top_.append((xx, yy - th)); bot_.append((xx, yy + th))
                dd.polygon(top_ + bot_[::-1], fill=(0, 0, 0, 255))
                nh = sq.size[1]
            yf = y0 + int(h * o["fecha"])
            top = int(yf - nh * o["fecha"])
            lay.alpha_composite(sq, (x0, top))
            # linha da pálpebra por cima, mais grossa, para ler como "pele descendo"
        else:
            lay.alpha_composite(crop, (x0, y0))
    lay.save(os.path.join(OUT, f"olho-{k}.png"))

# ---- bocas ----
# parâmetros: largura (fração), abertura (px orig), arredondado (0 = cantos finos, 1 = oval),
# dentes de cima, dentes de baixo, língua (0..1 altura), lábio de baixo mordido (F/V)
BOCAS = {
    "X": dict(w=1.00, ab=0, rd=0.0),
    "A": dict(w=0.90, ab=0, rd=0.0, aperta=True),
    "B": dict(w=0.94, ab=16, rd=0.15, dc=1, db=1),
    "C": dict(w=0.90, ab=46, rd=0.35, dc=1, lingua=0.35),
    "D": dict(w=0.90, ab=72, rd=0.45, dc=1, db=0.6, lingua=0.45),
    "E": dict(w=0.68, ab=48, rd=0.75, dc=0.7, lingua=0.3),
    "F": dict(w=0.30, ab=40, rd=1.0, lingua=0.0, sup=0.42),
    "G": dict(w=0.84, ab=12, rd=0.2, dc=1, morde=True),
    "H": dict(w=0.86, ab=40, rd=0.4, dc=1, lingua=0.85),
}
SS = 2 * S   # superamostragem

def boca(nome, p):
    im = Image.new("RGBA", (W0 * SS, H0 * SS), (0, 0, 0, 0))
    dr = ImageDraw.Draw(im)
    cx, cy = (L_CANTO[0] + R_CANTO[0]) / 2, (L_CANTO[1] + R_CANTO[1]) / 2 + 2
    ang = math.atan2(R_CANTO[1] - L_CANTO[1], R_CANTO[0] - L_CANTO[0])
    hw = (R_CANTO[0] - L_CANTO[0]) / 2 / math.cos(ang) * p["w"]
    ca, sa = math.cos(ang), math.sin(ang)
    P = lambda u, v: ((cx + u * ca - v * sa) * SS, (cy + u * sa + v * ca) * SS)
    ab, rd = p["ab"], p["rd"]
    traco = 11.5
    N = 60
    us = [hw * (-1 + 2 * i / N) for i in range(N + 1)]
    # o lábio de cima quase não sobe (maxilar de cima é fixo); o de baixo desce com o queixo
    pot = 1.6 - 1.1 * rd
    def perfil(u): return max(0.0, 1 - (abs(u) / hw) ** 2) ** (pot / 2)
    ks = p.get("sup", 0.30)
    sup = [(u, -ab * ks * perfil(u)) for u in us]
    inf = [(u, ab * (1 - ks) * perfil(u)) for u in us]
    linhaQ = lambda pts: [P(u, v) for u, v in pts]
    if ab == 0:
        pts = linhaQ([(u, 1.5 * math.sin(math.pi * (u + hw) / (2 * hw)) * (1 if not p.get("aperta") else 2.5)) for u in us])
        dr.line(pts, fill=(0, 0, 0, 255), width=int((traco * (1.25 if p.get("aperta") else 1)) * SS), joint="curve")
        for q in (pts[0], pts[-1]):
            r = traco * 0.62 * SS; dr.ellipse([q[0] - r, q[1] - r, q[0] + r, q[1] + r], fill=(0, 0, 0, 255))
        if p.get("aperta"):   # lábios apertados: tracinho dos cantos
            for s in (-1, 1):
                a0 = P(s * hw * 0.98, -6); a1 = P(s * hw * 1.04, 7)
                dr.line([a0, a1], fill=(0, 0, 0, 255), width=int(5 * SS))
        lab = 14
    else:
        contorno = linhaQ(sup) + linhaQ(list(reversed(inf)))
        # interior escuro
        boca_m = Image.new("L", im.size, 0)
        ImageDraw.Draw(boca_m).polygon(contorno, fill=255)
        inter = Image.new("RGBA", im.size, (14, 8, 8, 255))
        di = ImageDraw.Draw(inter)
        if p.get("lingua"):
            lh = ab * (1 - ks) * p["lingua"] * 1.1; bt = ab * (1 - ks)
            di.ellipse([P(-hw * 0.55, bt - lh)[0], P(0, bt - lh)[1], P(hw * 0.55, bt + lh)[0], P(0, bt + lh * 1.2)[1]], fill=(120, 44, 52, 255))
        def dentes(lado, alt):
            # fileira de dentes estilo trollface: faixa branca com divisórias pretas
            h = alt
            for i in range(N):
                u0, u1 = us[i], us[i + 1]
                y0 = sup[i][1] if lado < 0 else inf[i][1]
                y1 = y0 + (h if lado < 0 else -h) * perfil(u0) ** 0.3
                di.polygon([P(u0, y0 - 2 * lado), P(u1, y0 - 2 * lado), P(u1, y1), P(u0, y1)], fill=(246, 244, 238, 255))
            nd = 9 if hw > 90 else 5
            for j in range(1, nd):
                u = -hw + 2 * hw * j / nd
                y0 = (-ab * ks if lado < 0 else ab * (1 - ks)) * perfil(u)
                y1 = y0 + (h if lado < 0 else -h) * perfil(u) ** 0.3
                dr_i = di
                dr_i.line([P(u, y0), P(u + 1.5 * lado, y1)], fill=(0, 0, 0, 255), width=int(3.2 * SS))
            # linha que fecha a fileira
            dr_i = di
            dr_i.line([P(u, (sup if lado < 0 else inf)[i][1] + (h if lado < 0 else -h) * perfil(u) ** 0.3) for i, u in enumerate(us)], fill=(0, 0, 0, 255), width=int(3.2 * SS))
        if p.get("dc"):
            dentes(-1, min(ab * 0.5, 15) * p["dc"] + (ab * 0.5 if p.get("db") == 1 else 0) * 0 + (ab * 0.5 if p.get("db") == 1 else 0))
        if p.get("db") and p["db"] < 1:
            dentes(1, min(ab * 0.3, 10) * p["db"])
        im.paste(inter, (0, 0), boca_m)
        dr.line(contorno + [contorno[0]], fill=(0, 0, 0, 255), width=int(traco * SS), joint="curve")
        for q in (contorno[0], contorno[N]):
            r = traco * 0.55 * SS; dr.ellipse([q[0] - r, q[1] - r, q[0] + r, q[1] + r], fill=(0, 0, 0, 255))
        if p.get("morde"):   # F/V: dentes de cima apoiados no lábio de baixo
            lab = 10
        lab = ab * (1 - ks) + 16
    # lábio de baixo (o risquinho embaixo da boca no desenho original) acompanha o queixo
    lw = 0.32 * hw
    off = 26 if ab == 0 else 0
    lw = max(min(lw, 46), 30)
    if rd >= 0.75: lab += 8
    tp, bt2 = [], []
    for i in range(31):
        q = i / 30; u = -lw * 0.6 + 1.6 * lw * q - 6; v = lab + 3 - 3 * math.sin(math.pi * q)
        th = (0.8 + 2.6 * math.sin(math.pi * q) ** 0.8)
        tp.append(P(u, v - th)); bt2.append(P(u, v + th))
    dr.polygon(tp + bt2[::-1], fill=(0, 0, 0, 255))
    im = im.resize((W0 * S, H0 * S), Image.LANCZOS)
    im.save(os.path.join(OUT, f"boca-{nome}.png"))

for n, p in BOCAS.items():
    boca(n, p)

# folha de prova: todas as bocas e olhos sobre a base
prova = Image.new("RGBA", (W0 * 5, H0 * 3), (90, 90, 90, 255))
nomes = list(BOCAS)
for i, n in enumerate(nomes + ["o1", "o2", "o3", "o4", "orig"]):
    tile = base.copy()
    if n in BOCAS:
        tile.alpha_composite(Image.open(os.path.join(OUT, "olho-0.png"))); tile.alpha_composite(Image.open(os.path.join(OUT, f"boca-{n}.png")))
    elif n == "orig":
        tile = full.copy()
    else:
        tile.alpha_composite(Image.open(os.path.join(OUT, f"olho-{n[1]}.png"))); tile.alpha_composite(Image.open(os.path.join(OUT, "boca-X.png")))
    tile = tile.resize((W0, H0), Image.LANCZOS)
    prova.alpha_composite(tile, ((i % 5) * W0, (i // 5) * H0))
    ImageDraw.Draw(prova).text(((i % 5) * W0 + 8, (i // 5) * H0 + 6), n, fill=(255, 0, 0, 255))
prova.convert("RGB").save("/tmp/prova-rig.png")
print("ok")
