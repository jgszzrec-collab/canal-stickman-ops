import React from 'react';
import { Cam, V3, proj, rgb, discoChao, semente } from './motor3d';
import { Render, discoV, Texto3D, type Ator3D, type Quad, type Caixa, type Mundo } from './CasaEspelho';

// ---------------------------------------------------------------------------
// Cenário 3D do CURTO-05 "Coração na mão": quarto de criança à noite.
// 1 unidade = 1 cm, y para baixo (chão em y = 0). Câmera olha para +z com yaw 0.
// Parede do fundo (z = 240): janela por onde o homem entra. Parede esquerda (x = -200): cabeceira da cama.
// Parede direita (x = 200): porta do corredor (fresta de luz embaixo, abre para dentro).
// Parede da frente (z = -260): guarda-roupa e escrivaninha.
// ---------------------------------------------------------------------------
const P = (x: number, y: number, z: number): V3 => ({ x, y, z });
type RGB = [number, number, number];

export const QUARTO = {
  xE: -200, xD: 200, zFundo: 240, zFrente: -260, teto: -255,
  janela: { x0: -60, x1: 60, y0: -200, y1: -100 },
  cama: { x0: -194, x1: -50, z0: 120, z1: 215, topo: -58, estrado: -28 },
  porta: { z0: -40, z1: 50, alt: -205 },
  criado: { x0: -198, x1: -160, z0: 72, z1: 112, alt: -50 },
};

export type EstadoQuarto = {
  janelaAberta?: boolean;   // aberta (cortina voando) ou fechada com trinco
  luzCorredor?: number;     // 0..1 luz acesa no corredor (fresta embaixo da porta)
  sombras?: number;         // 0..1 duas sombras de pés na fresta
  porta?: number;           // 0..1 abertura da porta (1 = 90 graus)
  manha?: number;           // 0..1 luz do dia
  abajur?: number;          // 0..1 abajur do criado-mudo aceso
  relogio?: string;         // hora no despertador
  vento?: number;           // força da cortina
};

// cor do ambiente: noite azulada (luar) -> manhã quente
const tom = (e: EstadoQuarto) => {
  const m = e.manha ?? 0;
  return [0.5 + 0.62 * m, 0.55 + 0.5 * m, 0.78 + 0.1 * m] as RGB;
};

export const bordaPorta = (abre: number) => {
  const a = abre * Math.PI / 2, L = QUARTO.porta.z1 - QUARTO.porta.z0;
  return { x: QUARTO.xD - L * Math.sin(a), z: QUARTO.porta.z0 + L * Math.cos(a) };
};

const mundoQuarto = (e: EstadoQuarto, t: number): Mundo => {
  const { xE, xD, zFundo, zFrente, teto, janela: J, cama: C, porta: PT, criado: CR } = QUARTO;
  const k = tom(e);
  const c = (r: number, g: number, b: number) => rgb([r * k[0], g * k[1], b * k[2]]);
  const cc = (r: number, g: number, b: number): RGB => [r * k[0], g * k[1], b * k[2]];
  const zF = zFundo - 0.3, zFr = zFrente + 0.3;
  const luz = e.luzCorredor ?? 0;
  const fundo: Quad[] = [
    { pts: [P(xE, teto, zFundo), P(xD, teto, zFundo), P(xD, 0, zFundo), P(xE, 0, zFundo)], fill: 'url(#qParedeF)' },
    { pts: [P(xE, teto, zFrente), P(xE, teto, zFundo), P(xE, 0, zFundo), P(xE, 0, zFrente)], fill: 'url(#qParedeE)' },
    { pts: [P(xD, teto, zFundo), P(xD, teto, zFrente), P(xD, 0, zFrente), P(xD, 0, zFundo)], fill: 'url(#qParedeD)' },
    { pts: [P(xD, teto, zFrente), P(xE, teto, zFrente), P(xE, 0, zFrente), P(xD, 0, zFrente)], fill: c(58, 62, 80) },
    { pts: [P(xE, teto, zFrente), P(xD, teto, zFrente), P(xD, teto, zFundo), P(xE, teto, zFundo)], fill: c(30, 32, 44) },
    { pts: [P(xE, 0, zFrente), P(xD, 0, zFrente), P(xD, 0, zFundo), P(xE, 0, zFundo)], fill: 'url(#qPiso)' },
  ];
  // tábuas do piso
  for (let z = zFrente; z < zFundo; z += 18) fundo.push({ pts: [P(xE, -0.1, z), P(xD, -0.1, z), P(xD, -0.1, z + 0.9), P(xE, -0.1, z + 0.9)], fill: '#000', extra: { opacity: 0.3 } });
  for (let i = 0; i < 26; i++) { const z = zFrente + Math.floor(semente(i) * 27) * 18, x = xE + semente(i + 40) * 400; fundo.push({ pts: [P(x, -0.12, z), P(x + 0.9, -0.12, z), P(x + 0.9, -0.12, z + 18), P(x, -0.12, z + 18)], fill: '#000', extra: { opacity: 0.3 } }); }
  // papel de parede com bolinhas/estrelas nas paredes laterais e do fundo; rodapé
  for (let x = xE + 15; x < xD; x += 30) for (let y = teto + 25; y < -20; y += 34) {
    const dx = ((y / 34) | 0) % 2 ? 15 : 0;
    fundo.push({ pts: discoV(x + dx, y, zF - 0.05, 1.6, 6), fill: '#000', extra: { opacity: 0.16 } });
  }
  for (let z = zFrente + 15; z < zFundo; z += 30) for (let y = teto + 25; y < -20; y += 34) {
    const dz = ((y / 34) | 0) % 2 ? 15 : 0;
    fundo.push({ pts: Array.from({ length: 6 }, (_, i) => P(xE + 0.06, y + Math.sin(i / 6 * Math.PI * 2) * 1.6, z + dz + Math.cos(i / 6 * Math.PI * 2) * 1.6)), fill: '#000', extra: { opacity: 0.16 } });
    fundo.push({ pts: Array.from({ length: 6 }, (_, i) => P(xD - 0.06, y + Math.sin(i / 6 * Math.PI * 2) * 1.6, z + dz + Math.cos(i / 6 * Math.PI * 2) * 1.6)), fill: '#000', extra: { opacity: 0.16 } });
  }
  fundo.push({ pts: [P(xE, -9, zF - 0.1), P(xD, -9, zF - 0.1), P(xD, 0, zF - 0.1), P(xE, 0, zF - 0.1)], fill: c(200, 196, 186) });
  fundo.push({ pts: [P(xE + 0.1, -9, zFrente), P(xE + 0.1, -9, zFundo), P(xE + 0.1, 0, zFundo), P(xE + 0.1, 0, zFrente)], fill: c(190, 186, 176) });
  fundo.push({ pts: [P(xD - 0.1, -9, zFundo), P(xD - 0.1, -9, PT.z1 + 6), P(xD - 0.1, 0, PT.z1 + 6), P(xD - 0.1, 0, zFundo)], fill: c(190, 186, 176) });
  fundo.push({ pts: [P(xD - 0.1, -9, PT.z0 - 6), P(xD - 0.1, -9, zFrente), P(xD - 0.1, 0, zFrente), P(xD - 0.1, 0, PT.z0 - 6)], fill: c(190, 186, 176) });
  // estrelinhas que brilham no escuro, coladas no teto
  for (let i = 0; i < 22; i++) {
    const x = -170 + semente(i * 3 + 1) * 340, z = -200 + semente(i * 3 + 2) * 420, r = 2.4 + 1.6 * semente(i);
    const pts = Array.from({ length: 10 }, (_, j) => { const a = (j / 10) * Math.PI * 2, rr = j % 2 ? r * 0.45 : r; return P(x + Math.cos(a) * rr, teto + 0.4, z + Math.sin(a) * rr); });
    fundo.push({ pts, fill: '#b8ffb0', extra: { opacity: (0.35 + 0.25 * Math.sin(t * 0.7 + i)) * (1 - (e.manha ?? 0)) } });
  }

  // ---------- janela (parede do fundo) ----------
  fundo.push({ pts: [P(J.x0 - 8, J.y0 - 8, zF), P(J.x1 + 8, J.y0 - 8, zF), P(J.x1 + 8, J.y1 + 10, zF), P(J.x0 - 8, J.y1 + 10, zF)], fill: c(222, 218, 210) });
  const ceu = (e.manha ?? 0) > 0.5 ? '#bcd7ee' : '#16223e';
  fundo.push({ pts: [P(J.x0, J.y0, zF - 0.1), P(J.x1, J.y0, zF - 0.1), P(J.x1, J.y1, zF - 0.1), P(J.x0, J.y1, zF - 0.1)], fill: (e.manha ?? 0) > 0.5 ? ceu : 'url(#qCeu)' });
  // lua e galhos lá fora (sempre atrás do vidro)
  if ((e.manha ?? 0) < 0.5) fundo.push({ pts: discoV(34, -178, zF - 0.15, 9, 20), fill: '#e9edf2' });
  const galho = (x0: number, y0: number, x1: number, y1: number, w: number) => fundo.push({ pts: [P(x0, y0 - w, zF - 0.2), P(x1, y1 - w * 0.4, zF - 0.2), P(x1, y1 + w * 0.4, zF - 0.2), P(x0, y0 + w, zF - 0.2)], fill: '#05070c' });
  const bal = Math.sin(t * 1.3) * 1.5;
  galho(J.x0, -150, -10, -168 + bal, 3); galho(-10, -168 + bal, 25, -190 + bal, 1.6); galho(-30, -160, -5, -140 + bal, 1.2); galho(J.x0, -118, -35, -112 + bal, 2);
  // peitoril
  fundo.push({ pts: [P(J.x0 - 12, J.y1 + 4, zF - 0.5), P(J.x1 + 12, J.y1 + 4, zF - 0.5), P(J.x1 + 12, J.y1 + 10, zF - 0.5), P(J.x0 - 12, J.y1 + 10, zF - 0.5)], fill: c(190, 186, 176) });
  const caixas: Caixa[] = [];
  caixas.push({ min: P(J.x0 - 12, J.y1 + 2, zF - 10), max: P(J.x1 + 12, J.y1 + 5, zF), cor: cc(210, 206, 196), sombra: false });
  const det: Quad[] = [];
  if (e.janelaAberta) {
    // duas folhas abertas para fora: aparecem finas nas laterais do vão
    for (const [xa, xb] of [[J.x0, J.x0 + 6], [J.x1 - 6, J.x1]]) fundo.push({ pts: [P(xa, J.y0, zF - 0.3), P(xb, J.y0, zF - 0.3), P(xb, J.y1, zF - 0.3), P(xa, J.y1, zF - 0.3)], fill: c(170, 166, 160) });
  } else {
    // fechada: vidro, caixilho no meio e trinco virado
    fundo.push({ pts: [P(J.x0, J.y0, zF - 0.4), P(J.x1, J.y0, zF - 0.4), P(J.x1, J.y1, zF - 0.4), P(J.x0, J.y1, zF - 0.4)], fill: 'url(#qVidro)' });
    for (const [xa, xb] of [[J.x0, J.x0 + 4], [-2.5, 2.5], [J.x1 - 4, J.x1]]) fundo.push({ pts: [P(xa, J.y0, zF - 0.5), P(xb, J.y0, zF - 0.5), P(xb, J.y1, zF - 0.5), P(xa, J.y1, zF - 0.5)], fill: c(226, 222, 214) });
    fundo.push({ pts: [P(J.x0, -151, zF - 0.5), P(J.x1, -151, zF - 0.5), P(J.x1, -148, zF - 0.5), P(J.x0, -148, zF - 0.5)], fill: c(226, 222, 214) });
    caixas.push({ min: P(-3, -142, zF - 4), max: P(3, -128, zF - 0.6), cor: [150, 150, 158], sombra: false });
    caixas.push({ min: P(-1, -136, zF - 7), max: P(9, -133, zF - 4), cor: [170, 170, 176], sombra: false });
  }
  // cortinas claras: voando com o vento quando a janela está aberta
  const vento = e.janelaAberta ? (e.vento ?? 1) : 0;
  for (const lado of [-1, 1]) {
    const xBase = lado < 0 ? J.x0 - 22 : J.x1 + 22;
    const n = 6;
    for (let i = 0; i < n; i++) {
      const u0 = i / n, u1 = (i + 1) / n;
      const ond = (u: number) => vento * (18 * Math.sin(t * 2.1 + u * 3 + lado) + 10 * Math.sin(t * 3.7 + u * 5)) * u;
      const xa = xBase - lado * 14 * u0 + lado * 0, xb = xBase - lado * 14 * u1;
      const ya = -215 + 130 * u0, yb = -215 + 130 * u1;
      const za = zF - 3 - Math.max(0, ond(u0)) * 1.2, zb = zF - 3 - Math.max(0, ond(u1)) * 1.2;
      const larg = 26 + 4 * Math.sin(t * 1.7 + i);
      det.push({ pts: [P(xa - lado * 0, ya, za), P(xa + lado * larg, ya, za), P(xb + lado * larg + lado * ond(u1) * 0.6, yb, zb), P(xb + lado * ond(u1) * 0.2, yb, zb)], fill: c(196, 204, 214), extra: { opacity: 0.55 } });
    }
  }
  caixas.push({ min: P(J.x0 - 40, -219, zF - 6), max: P(J.x1 + 40, -216, zF - 2), cor: cc(90, 70, 56), sombra: false });   // varão

  // ---------- porta (parede direita) ----------
  const ab = e.porta ?? 0;
  const vaoLuz = luz > 0 ? `rgb(${Math.round(60 + 170 * luz)},${Math.round(40 + 130 * luz)},${Math.round(20 + 60 * luz)})` : '#050506';
  fundo.push({ pts: [P(xD - 0.2, PT.alt - 8, PT.z1 + 8), P(xD - 0.2, PT.alt - 8, PT.z0 - 8), P(xD - 0.2, 0, PT.z0 - 8), P(xD - 0.2, 0, PT.z1 + 8)], fill: c(222, 218, 210) });  // batente
  fundo.push({ pts: [P(xD - 0.3, PT.alt, PT.z1), P(xD - 0.3, PT.alt, PT.z0), P(xD - 0.3, 0, PT.z0), P(xD - 0.3, 0, PT.z1)], fill: vaoLuz });
  // folha da porta (gira na dobradiça de z0, abre para dentro do quarto)
  const b = bordaPorta(ab);
  det.push({ pts: [P(xD - 0.5, PT.alt + 1, PT.z0), P(b.x - 0.5, PT.alt + 1, b.z), P(b.x - 0.5, -1.5, b.z), P(xD - 0.5, -1.5, PT.z0)], fill: c(150, 120, 96) });
  for (const [ya, yb] of [[-190, -120], [-100, -20]]) {
    const q = (u: number, y: number) => P(xD - 0.6 - (xD - b.x) * u, y, PT.z0 + (b.z - PT.z0) * u);
    det.push({ pts: [q(0.15, ya), q(0.85, ya), q(0.85, yb), q(0.15, yb)], fill: c(128, 100, 80) });
  }
  { const q = (u: number, y: number) => P(xD - 0.8 - (xD - b.x) * u, y, PT.z0 + (b.z - PT.z0) * u); det.push({ pts: [q(0.86, -106), q(0.94, -106), q(0.94, -100), q(0.86, -100)], fill: '#c9b27a' }); }
  // fresta de luz embaixo da porta (e o leque de luz quando a porta abre)
  if (luz > 0.01) {
    const s = e.sombras ?? 0;
    fundo.push({ pts: [P(xD - 1, -0.2, PT.z0), P(xD - 1, -0.2, PT.z1), P(xD - 60, -0.2, PT.z1 + 15), P(xD - 60, -0.2, PT.z0 - 15)], fill: 'url(#qFresta)', extra: { opacity: luz } });
    if (s > 0.01) for (const zc of [-12, 24]) {
      for (const dz of [-5, 5]) fundo.push({ pts: [P(xD - 0.5, -0.25, zc + dz - 3), P(xD - 0.5, -0.25, zc + dz + 3), P(xD - 50, -0.25, zc + dz * 1.6 + 3), P(xD - 50, -0.25, zc + dz * 1.6 - 3)], fill: '#000', extra: { opacity: 0.85 * s * luz } });
    }
    if (ab > 0.005) fundo.push({ pts: [P(xD - 1, -0.3, b.z), P(xD - 1, -0.3, PT.z1), P(xD - 260, -0.3, PT.z1 + 120 * ab + 40), P(xD - 260, -0.3, b.z + 30 * ab)], fill: 'url(#qLeque)', extra: { opacity: luz } });
  }
  // interruptor e pôster de foguete na parede direita
  fundo.push({ pts: [P(xD - 0.4, -120, PT.z1 + 14), P(xD - 0.4, -120, PT.z1 + 22), P(xD - 0.4, -108, PT.z1 + 22), P(xD - 0.4, -108, PT.z1 + 14)], fill: c(230, 226, 218) });
  fundo.push({ pts: [P(xD - 0.4, -200, 110), P(xD - 0.4, -200, 170), P(xD - 0.4, -120, 170), P(xD - 0.4, -120, 110)], fill: c(30, 40, 80) });
  fundo.push({ pts: [P(xD - 0.5, -190, 140), P(xD - 0.5, -170, 147), P(xD - 0.5, -140, 147), P(xD - 0.5, -140, 133), P(xD - 0.5, -170, 133)], fill: c(220, 220, 225) });
  fundo.push({ pts: [P(xD - 0.6, -140, 137), P(xD - 0.6, -140, 143), P(xD - 0.6, -128, 140)], fill: c(240, 140, 40) });
  for (let i = 0; i < 6; i++) fundo.push({ pts: discoV(0, 0, 0, 0.8, 5).map((p) => P(xD - 0.5, -195 + semente(i + 70) * 60 + p.y, 115 + semente(i + 80) * 50 + p.x)), fill: '#fff' });

  // ---------- cama (parede esquerda, embaixo da janela) ----------
  det.push({ pts: [P(C.x0, -0.2, C.z0), P(C.x1, -0.2, C.z0), P(C.x1, -0.2, C.z1), P(C.x0, -0.2, C.z1)], fill: '#000', extra: { opacity: 0.55 } });   // escuro embaixo da cama
  caixas.push({ min: P(xE, -95, C.z0 - 4), max: P(xE + 6, 0, C.z1 + 4), cor: cc(120, 84, 60), id: 'cabeceira' });
  for (const [x, z] of [[C.x0 + 2, C.z0 + 2], [C.x1 - 6, C.z0 + 2], [C.x1 - 6, C.z1 - 6]]) caixas.push({ min: P(x, C.estrado, z), max: P(x + 4, 0, z + 4), cor: cc(110, 78, 56) });
  caixas.push({ min: P(C.x1 - 6, -70, C.z0 - 2), max: P(C.x1, 0, C.z1 + 2), cor: cc(120, 84, 60) });   // peseira baixa
  caixas.push({ min: P(C.x0, -42, C.z0), max: P(C.x1 - 6, C.estrado, C.z1), cor: cc(120, 84, 60), sombra: false, id: 'estrado' });
  caixas.push({ min: P(C.x0 + 1, C.topo + 2, C.z0 + 2), max: P(C.x1 - 7, -42, C.z1 - 2), cor: cc(214, 214, 220), sombra: false, sobre: 'estrado', ordem: 1, id: 'colchao' });
  caixas.push({ min: P(C.x0 + 34, C.topo - 2, C.z0 - 1), max: P(C.x1 - 6, C.topo + 2, C.z1 + 1), cor: cc(70, 110, 170), sombra: false, sobre: 'estrado', ordem: 2, id: 'coberta' });
  det.push({ pts: [P(C.x0 + 34, C.topo + 2, C.z0 - 1.2), P(C.x1 - 6, C.topo + 2, C.z0 - 1.2), P(C.x1 - 6, C.topo + 30, C.z0 - 1.2), P(C.x0 + 34, C.topo + 30, C.z0 - 1.2)], fill: c(62, 98, 156), sobre: 'estrado', ordem: 3 });   // aba da coberta caindo
  for (let i = 0; i < 5; i++) det.push({ pts: [P(C.x0 + 44 + i * 20, C.topo - 2.2, C.z0 + 4), P(C.x0 + 50 + i * 20, C.topo - 2.2, C.z0 + 4), P(C.x0 + 50 + i * 20, C.topo - 2.2, C.z1 - 4), P(C.x0 + 44 + i * 20, C.topo - 2.2, C.z1 - 4)], fill: c(240, 200, 80), extra: { opacity: 0.6 }, sobre: 'estrado', ordem: 4 });
  caixas.push({ min: P(C.x0 + 4, C.topo - 10, C.z0 + 18), max: P(C.x0 + 30, C.topo + 2, C.z1 - 18), cor: cc(232, 232, 236), sombra: false, sobre: 'estrado', ordem: 3 });   // travesseiro
  // ursinho no pé da cama
  caixas.push({ min: P(C.x1 - 30, C.topo - 16, C.z1 - 26), max: P(C.x1 - 16, C.topo - 2, C.z1 - 14), cor: cc(150, 100, 60), sombra: false, sobre: 'estrado', ordem: 5 });
  caixas.push({ min: P(C.x1 - 28, C.topo - 26, C.z1 - 24), max: P(C.x1 - 18, C.topo - 16, C.z1 - 16), cor: cc(160, 108, 66), sombra: false, sobre: 'estrado', ordem: 6 });
  // prateleira acima da cama com livros e um foguete de brinquedo
  caixas.push({ min: P(xE, -152, 135), max: P(xE + 18, -148, 205), cor: cc(120, 84, 60), sombra: false });
  for (let i = 0; i < 6; i++) caixas.push({ min: P(xE + 2, -152 - 16 - 6 * semente(i + 3), 140 + i * 6), max: P(xE + 14, -152, 145 + i * 6), cor: cc(...([[170, 50, 50], [50, 90, 160], [220, 180, 60], [60, 140, 80], [140, 80, 160], [230, 120, 40]][i] as RGB)), sombra: false });
  caixas.push({ min: P(xE + 4, -178, 186), max: P(xE + 12, -152, 194), cor: cc(220, 220, 228), sombra: false });
  // desenho da família colado na parede acima da cabeceira (mãe, pai, ele, corações)
  fundo.push({ pts: [P(xE + 0.4, -215, 150), P(xE + 0.4, -215, 195), P(xE + 0.4, -172, 195), P(xE + 0.4, -172, 150)], fill: c(240, 238, 228) });
  for (const [z0, h] of [[158, 30], [172, 26], [185, 16]]) fundo.push({ pts: [P(xE + 0.5, -178 - h, z0), P(xE + 0.5, -178 - h, z0 + 1.2), P(xE + 0.5, -178, z0 + 1.2), P(xE + 0.5, -178, z0)], fill: '#222' });
  for (const z0 of [165, 180]) fundo.push({ pts: [P(xE + 0.5, -206, z0), P(xE + 0.5, -209, z0 + 2), P(xE + 0.5, -206, z0 + 4), P(xE + 0.5, -201, z0 + 2)], fill: '#d23' });

  // ---------- criado-mudo com despertador e abajur ----------
  caixas.push({ min: P(CR.x0, CR.alt, CR.z0), max: P(CR.x1, 0, CR.z1), cor: cc(150, 110, 80), id: 'criado' });
  det.push({ pts: [P(CR.x1 + 0.3, -40, CR.z0 + 4), P(CR.x1 + 0.3, -40, CR.z1 - 4), P(CR.x1 + 0.3, -26, CR.z1 - 4), P(CR.x1 + 0.3, -26, CR.z0 + 4)], fill: c(120, 86, 62) });
  caixas.push({ min: P(CR.x1 - 0.5, -34, 90), max: P(CR.x1 + 1.5, -32, 96), cor: [200, 180, 120], sombra: false });
  caixas.push({ min: P(-176, -60, 80), max: P(-164, -50, 100), cor: [24, 24, 28], sombra: false, sobre: 'criado', ordem: 2, id: 'relogio' });
  caixas.push({ min: P(-194, -54, 95), max: P(-182, -50, 107), cor: cc(200, 200, 205), sombra: false, sobre: 'criado', ordem: 2 });
  caixas.push({ min: P(-189.5, -80, 99.5), max: P(-186.5, -54, 102.5), cor: cc(200, 200, 205), sombra: false, sobre: 'criado', ordem: 3 });
  caixas.push({ min: P(-198, -100, 91), max: P(-178, -80, 111), cor: (e.abajur ?? 0) > 0.5 ? [255, 214, 150] : cc(230, 200, 150), sombra: false, sobre: 'criado', ordem: 4 });
  caixas.push({ min: P(-186, -56, 76), max: P(-180, -50, 84), cor: cc(220, 80, 70), sombra: false, sobre: 'criado', ordem: 2 });   // copinho de canetas
  caixas.push({ min: P(-184, -66, 79), max: P(-183, -56, 80), cor: [40, 80, 200], sombra: false, sobre: 'criado', ordem: 3 });      // a caneta azul dos corações

  // ---------- parede da frente: guarda-roupa e escrivaninha ----------
  caixas.push({ min: P(-195, -190, zFrente), max: P(-110, 0, zFrente + 55), cor: cc(170, 150, 120) });
  det.push({ pts: [P(-153, -186, zFrente + 55.3), P(-152, -186, zFrente + 55.3), P(-152, -4, zFrente + 55.3), P(-153, -4, zFrente + 55.3)], fill: '#120e0b' });
  for (const x of [-160, -146]) det.push({ pts: [P(x, -110, zFrente + 55.4), P(x + 2, -110, zFrente + 55.4), P(x + 2, -90, zFrente + 55.4), P(x, -90, zFrente + 55.4)], fill: '#c9b27a' });
  caixas.push({ min: P(70, -74, zFrente), max: P(175, -70, zFrente + 60), cor: cc(200, 200, 205), id: 'mesa' });
  for (const x of [72, 169]) caixas.push({ min: P(x, -70, zFrente + 52), max: P(x + 4, 0, zFrente + 56), cor: cc(180, 180, 186) });
  caixas.push({ min: P(105, -46, zFrente + 70), max: P(145, -42, zFrente + 105), cor: cc(220, 60, 60) });   // cadeira
  caixas.push({ min: P(105, -100, zFrente + 102), max: P(145, -46, zFrente + 106), cor: cc(220, 60, 60) });
  for (const [x, z] of [[106, zFrente + 71], [141, zFrente + 71], [141, zFrente + 101]]) caixas.push({ min: P(x, -42, z), max: P(x + 3, 0, z + 3), cor: cc(90, 90, 96) });
  caixas.push({ min: P(150, -110, zFrente + 8), max: P(156, -74, zFrente + 14), cor: [40, 40, 44], sombra: false, sobre: 'mesa', ordem: 2 });
  caixas.push({ min: P(140, -116, zFrente + 4), max: P(166, -108, zFrente + 22), cor: cc(60, 160, 140), sombra: false, sobre: 'mesa', ordem: 3 });
  caixas.push({ min: P(80, -80, zFrente + 10), max: P(110, -74, zFrente + 30), cor: cc(230, 200, 80), sombra: false, sobre: 'mesa', ordem: 2 });
  det.push({ pts: [P(112, -74.3, zFrente + 20), P(138, -74.3, zFrente + 18), P(140, -74.3, zFrente + 40), P(114, -74.3, zFrente + 42)], fill: c(245, 245, 240), sobre: 'mesa', ordem: 2 });
  for (const [x, y, w, h, cor] of [[80, -190, 40, 50, [230, 120, 60]], [130, -200, 36, 44, [80, 160, 220]], [-60, -200, 50, 60, [120, 200, 120]]] as [number, number, number, number, RGB][]) {
    fundo.push({ pts: [P(x + w, y, zFr), P(x, y, zFr), P(x, y + h, zFr), P(x + w, y + h, zFr)], fill: c(240, 238, 228) });
    fundo.push({ pts: [P(x + w - 5, y + 5, zFr + 0.1), P(x + 5, y + 5, zFr + 0.1), P(x + 5, y + h - 5, zFr + 0.1), P(x + w - 5, y + h - 5, zFr + 0.1)], fill: c(...cor), extra: { opacity: 0.5 } });
  }
  // ---------- tapete e brinquedos ----------
  fundo.push({ pts: [P(-60, -0.3, -80), P(110, -0.3, -80), P(110, -0.3, 90), P(-60, -0.3, 90)], fill: c(90, 140, 120) });
  for (let i = 0; i < 5; i++) fundo.push({ pts: [P(-50 + i * 34, -0.35, -70), P(-38 + i * 34, -0.35, -70), P(-38 + i * 34, -0.35, 80), P(-50 + i * 34, -0.35, 80)], fill: c(230, 210, 120), extra: { opacity: 0.5 } });
  caixas.push({ min: P(105, -48, 196), max: P(175, 0, 236), cor: cc(200, 70, 60) });   // baú de brinquedos
  caixas.push({ min: P(103, -52, 194), max: P(177, -48, 238), cor: cc(220, 90, 70), sombra: false });
  caixas.push({ min: P(130, -70, 205), max: P(150, -52, 225), cor: cc(240, 200, 60), sombra: false });
  caixas.push({ min: P(20, -12, -30), max: P(44, 0, -18), cor: cc(220, 60, 60) });     // carrinho
  for (const x of [23, 37]) for (const z of [-32, -18.5]) caixas.push({ min: P(x, -4, z), max: P(x + 5, 0, z + 1.5), cor: [20, 20, 22], sombra: false });
  det.push({ pts: discoChao({} as Cam, 70, 40, 10, 10, -10.2), fill: c(240, 150, 60) });   // bola (vista de cima)
  caixas.push({ min: P(-30, -3, 30), max: P(-4, 0, 46), cor: cc(40, 90, 200) });          // livro de colorir no chão
  // luminária do teto (apagada)
  fundo.push({ pts: discoChao({} as Cam, 0, 0, 24, 24, teto + 0.5), fill: c(210, 206, 196) });
  return { fundo, caixas, detalhes: det };
};

export type QuartoProps = EstadoQuarto & { cam: Cam; t: number; atores?: Ator3D[]; frente?: React.ReactNode };

export const Quarto: React.FC<QuartoProps> = (props) => {
  const { cam, t, atores = [], frente } = props;
  const m = mundoQuarto(props, t);
  const k = tom(props);
  const luz = props.luzCorredor ?? 0, manha = props.manha ?? 0;
  const relogio = props.relogio ?? '02:59';
  const rel = proj(cam, P(-170, -55, 79.6));
  const ab = proj(cam, P(-188, -90, 101));
  const jan = proj(cam, P(0, -150, 230));
  const porta = proj(cam, P(195, -2, 5));
  return (
    <svg width={cam.W} height={cam.H} style={{ position: 'absolute' }}>
      <defs>
        <linearGradient id="qParedeF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={rgb([70 * k[0], 78 * k[1], 104 * k[2]])} /><stop offset="1" stopColor={rgb([92 * k[0], 100 * k[1], 126 * k[2]])} /></linearGradient>
        <linearGradient id="qParedeE" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={rgb([44 * k[0], 50 * k[1], 70 * k[2]])} /><stop offset="1" stopColor={rgb([78 * k[0], 86 * k[1], 112 * k[2]])} /></linearGradient>
        <linearGradient id="qParedeD" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stopColor={rgb([40 * k[0], 46 * k[1], 64 * k[2]])} /><stop offset="1" stopColor={rgb([72 * k[0], 80 * k[1], 104 * k[2]])} /></linearGradient>
        <linearGradient id="qPiso" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor={rgb([70 * k[0], 52 * k[1], 40 * k[2]])} /><stop offset="1" stopColor={rgb([110 * k[0], 82 * k[1], 60 * k[2]])} /></linearGradient>
        <linearGradient id="qCeu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0c1430" /><stop offset="1" stopColor="#2a3a62" /></linearGradient>
        <linearGradient id="qVidro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#cfe0f0" stopOpacity="0.16" /><stop offset="0.45" stopColor="#cfe0f0" stopOpacity="0.03" /><stop offset="0.5" stopColor="#ffffff" stopOpacity="0.14" /><stop offset="0.56" stopColor="#cfe0f0" stopOpacity="0.02" /><stop offset="1" stopColor="#000" stopOpacity="0.2" /></linearGradient>
        <linearGradient id="qFresta" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#ffd08a" stopOpacity="0" /><stop offset="0.75" stopColor="#ffc070" stopOpacity="0.35" /><stop offset="1" stopColor="#ffe2a8" stopOpacity="0.95" /></linearGradient>
        <linearGradient id="qLeque" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#ffcf8a" stopOpacity="0" /><stop offset="1" stopColor="#ffcf8a" stopOpacity="0.55" /></linearGradient>
        <radialGradient id="qLua" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#9fb8ff" stopOpacity="0.28" /><stop offset="1" stopColor="#9fb8ff" stopOpacity="0" /></radialGradient>
        <radialGradient id="qAbajur" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#ffd9a0" stopOpacity="0.6" /><stop offset="1" stopColor="#ff9d4a" stopOpacity="0" /></radialGradient>
        <radialGradient id="qPorta" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#ffcf8a" stopOpacity="0.35" /><stop offset="1" stopColor="#ffcf8a" stopOpacity="0" /></radialGradient>
        <filter id="qRebo" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="5" /><feColorMatrix values="0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0.9 -0.35" /></filter>
      </defs>
      <rect width={cam.W} height={cam.H} fill="#04050a" />
      <Render cam={cam} m={{ ...m, caixas: [], detalhes: [] }} atores={[]} prefixo="qf" />
      {jan.prof > 10 && manha < 0.5 && <ellipse cx={jan.x} cy={jan.y + 60 * jan.s} rx={150 * jan.s} ry={170 * jan.s} fill="url(#qLua)" />}
      <Render cam={cam} m={{ ...m, fundo: [] }} atores={[...atores, ...(rel.prof > 8 ? [{ prof: proj(cam, P(-170, -55, 80)).prof - 0.6, el: <Texto3D cam={cam} p={P(-170, -55, 79.4)} tam={3.4} cor="#ff3a2a" texto={relogio} peso={800} /> }] : [])]} prefixo="qr" />
      {ab.prof > 10 && (props.abajur ?? 0) > 0 && <circle cx={ab.x} cy={ab.y} r={130 * ab.s} fill="url(#qAbajur)" opacity={props.abajur} />}
      {porta.prof > 10 && luz > 0 && <ellipse cx={porta.x} cy={porta.y} rx={70 * porta.s} ry={22 * porta.s} fill="url(#qPorta)" opacity={luz} />}
      {manha > 0 && <rect width={cam.W} height={cam.H} fill="#ffcf8a" opacity={0.08 * manha} style={{ mixBlendMode: 'screen' }} />}
      {frente}
      <rect width={cam.W} height={cam.H} filter="url(#qRebo)" opacity={0.06} style={{ mixBlendMode: 'overlay' }} />
    </svg>
  );
};
