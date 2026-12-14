import React from 'react';
import { Cam, V3, proj, rgb, discoChao, semente } from './motor3d';
import { Render, discoV, Texto3D, type Ator3D, type Quad, type Caixa, type Mundo } from './CasaEspelho';
import { bloco, almofada, esfera, torno, prisma, girarY, deformar, normV, type Solido, type RGB, type Luzes, type Material, type Malha } from './solidos';

// ---------------------------------------------------------------------------
// Cenário 3D do CURTO-05 "Coração na mão": quarto de criança à noite.
// 1 unidade = 1 cm, y para baixo (chão em y = 0). Câmera olha para +z com yaw 0.
// Parede do fundo (z = 240): janela por onde o homem entra. Parede esquerda (x = -200): cabeceira da cama.
// Parede direita (x = 200): porta do corredor (fresta de luz embaixo, abre para dentro).
// Parede da frente (z = -260): guarda-roupa e escrivaninha.
// v2 (qualidade): móveis e objetos são SÓLIDOS (solidos.tsx) com cantos arredondados, torneados e
// estofados, materiais (madeira, tecido, metal, plástico), contorno só na silhueta, sombra de contato e
// ordenação por ocupação espacial (ordem.ts). Luz da lua entra pela janela e desenha o vão no piso.
// ---------------------------------------------------------------------------
const P = (x: number, y: number, z: number): V3 => ({ x, y, z });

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
  pernasCoberta?: { x: number; z: number } | null; // protagonista sentado: as pernas fazem volume embaixo do cobertor
  cobertaAfastada?: number; // 0..1 cobertor puxado para trás (quando ele põe o pé no chão)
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
// ponto preso na folha da porta: u = 0 na dobradiça .. 1 na borda; d = distância da face de dentro
export const pontoPorta = (abre: number, u: number, y: number, d = 0) => {
  const a = abre * Math.PI / 2, L = QUARTO.porta.z1 - QUARTO.porta.z0;
  const x0 = QUARTO.xD - 4.5 - d;
  const dx = x0 - QUARTO.xD, dz = u * L;
  return P(QUARTO.xD + dx * Math.cos(a) - dz * Math.sin(a), y, QUARTO.porta.z0 + dx * Math.sin(a) + dz * Math.cos(a));
};

// direção da luz da lua (entra pela janela do fundo, desce e vem para a frente do quarto)
const LUA = normV(P(0.22, 0.62, -0.76));

export const mundoQuarto = (e: EstadoQuarto, t: number): Mundo => {
  const { xE, xD, zFundo, zFrente, teto, janela: J, cama: C, porta: PT, criado: CR } = QUARTO;
  const k = tom(e);
  const manha = e.manha ?? 0;
  const c = (r: number, g: number, b: number) => rgb([r * k[0], g * k[1], b * k[2]]);
  const cc = (r: number, g: number, b: number): RGB => [r * k[0], g * k[1], b * k[2]];
  const zF = zFundo - 0.3, zFr = zFrente + 0.3;
  const luz = e.luzCorredor ?? 0;
  const S: Solido[] = [];
  const sol = (malha: Malha, cor: RGB, mat: Material, extra: Partial<Solido> = {}) => S.push({ malha, cor, mat, ...extra });

  // ================= paredes, piso, teto =================
  const fundo: Quad[] = [
    { pts: [P(xE, teto, zFundo), P(xD, teto, zFundo), P(xD, 0, zFundo), P(xE, 0, zFundo)], fill: 'url(#qParedeF)' },
    { pts: [P(xE, teto, zFrente), P(xE, teto, zFundo), P(xE, 0, zFundo), P(xE, 0, zFrente)], fill: 'url(#qParedeE)' },
    { pts: [P(xD, teto, zFundo), P(xD, teto, zFrente), P(xD, 0, zFrente), P(xD, 0, zFundo)], fill: 'url(#qParedeD)' },
    { pts: [P(xD, teto, zFrente), P(xE, teto, zFrente), P(xE, 0, zFrente), P(xD, 0, zFrente)], fill: c(58, 62, 80) },
    { pts: [P(xE, teto, zFrente), P(xD, teto, zFrente), P(xD, teto, zFundo), P(xE, teto, zFundo)], fill: c(30, 32, 44) },
    { pts: [P(xE, 0, zFrente), P(xD, 0, zFrente), P(xD, 0, zFundo), P(xE, 0, zFundo)], fill: 'url(#qPiso)' },
  ];
  // tábuas do piso: cada tábua com seu tom, frestas e emendas desencontradas
  for (let z = zFrente, i = 0; z < zFundo; z += 18, i++) {
    const v = semente(i * 7.3);
    fundo.push({ pts: [P(xE, -0.05, z), P(xD, -0.05, z), P(xD, -0.05, z + 18), P(xE, -0.05, z + 18)], fill: v > 0.5 ? '#fff' : '#000', extra: { opacity: 0.025 + 0.05 * Math.abs(v - 0.5) } });
    fundo.push({ pts: [P(xE, -0.1, z), P(xD, -0.1, z), P(xD, -0.1, z + 0.9), P(xE, -0.1, z + 0.9)], fill: '#000', extra: { opacity: 0.38 } });
    for (let j = 0; j < 3; j++) { const x = xE + ((semente(i * 3 + j + 40) * 400 + j * 133) % 400); fundo.push({ pts: [P(x, -0.12, z), P(x + 0.8, -0.12, z), P(x + 0.8, -0.12, z + 18), P(x, -0.12, z + 18)], fill: '#000', extra: { opacity: 0.32 } }); }
    // veios da madeira
    for (let j = 0; j < 2; j++) { const x0 = xE + semente(i * 5 + j) * 360, zz = z + 5 + j * 7; fundo.push({ pts: [P(x0, -0.11, zz), P(x0 + 40, -0.11, zz + 0.6), P(x0 + 40, -0.11, zz + 1.0), P(x0, -0.11, zz + 0.4)], fill: '#000', extra: { opacity: 0.12 } }); }
  }
  // papel de parede: bolinhas em losango nas três paredes
  for (let x = xE + 15; x < xD; x += 30) for (let y = teto + 25; y < -20; y += 34) {
    const dx = ((y / 34) | 0) % 2 ? 15 : 0;
    fundo.push({ pts: discoV(x + dx, y, zF - 0.05, 1.6, 6), fill: '#000', extra: { opacity: 0.16 } });
  }
  for (let z = zFrente + 15; z < zFundo; z += 30) for (let y = teto + 25; y < -20; y += 34) {
    const dz = ((y / 34) | 0) % 2 ? 15 : 0;
    fundo.push({ pts: Array.from({ length: 6 }, (_, i) => P(xE + 0.06, y + Math.sin(i / 6 * Math.PI * 2) * 1.6, z + dz + Math.cos(i / 6 * Math.PI * 2) * 1.6)), fill: '#000', extra: { opacity: 0.16 } });
    fundo.push({ pts: Array.from({ length: 6 }, (_, i) => P(xD - 0.06, y + Math.sin(i / 6 * Math.PI * 2) * 1.6, z + dz + Math.cos(i / 6 * Math.PI * 2) * 1.6)), fill: '#000', extra: { opacity: 0.16 } });
  }
  // sombra de canto (oclusão ambiente) onde parede encontra piso e teto
  fundo.push({ pts: [P(xE, -0.2, zFundo - 30), P(xD, -0.2, zFundo - 30), P(xD, -0.2, zFundo), P(xE, -0.2, zFundo)], fill: 'url(#qOclZ)' });
  fundo.push({ pts: [P(xE, -0.2, zFrente), P(xE + 30, -0.2, zFrente), P(xE + 30, -0.2, zFundo), P(xE, -0.2, zFundo)], fill: 'url(#qOclXE)' });
  fundo.push({ pts: [P(xD - 30, -0.2, zFrente), P(xD, -0.2, zFrente), P(xD, -0.2, zFundo), P(xD - 30, -0.2, zFundo)], fill: 'url(#qOclXD)' });
  fundo.push({ pts: [P(xE, teto, zF - 0.1), P(xD, teto, zF - 0.1), P(xD, teto + 40, zF - 0.1), P(xE, teto + 40, zF - 0.1)], fill: 'url(#qOclTeto)' });
  // estrelinhas que brilham no escuro, coladas no teto
  for (let i = 0; i < 22; i++) {
    const x = -170 + semente(i * 3 + 1) * 340, z = -200 + semente(i * 3 + 2) * 420, r = 2.4 + 1.6 * semente(i);
    const pts = Array.from({ length: 10 }, (_, j) => { const a = (j / 10) * Math.PI * 2, rr = j % 2 ? r * 0.45 : r; return P(x + Math.cos(a) * rr, teto + 0.4, z + Math.sin(a) * rr); });
    fundo.push({ pts, fill: '#b8ffb0', extra: { opacity: (0.35 + 0.25 * Math.sin(t * 0.7 + i)) * (1 - manha) } });
  }
  // rodapé com espessura e frisos (sólidos encostados nas paredes)
  const rod = cc(120, 124, 142);   // rodapé pintado no tom da parede (claro demais saltava da cena)
  sol(bloco(P(xE, -10, zFrente), P(xE + 1.6, 0, C.z0 - 6), 0.5, 1), rod, 'pintura', { contorno: 0.6 });
  sol(bloco(P(xE, -10, C.z1 + 6), P(xE + 1.6, 0, zFundo), 0.5, 1), rod, 'pintura', { contorno: 0.6 });
  sol(bloco(P(xE, -10, zFundo - 1.6), P(xD, 0, zFundo), 0.5, 1), rod, 'pintura', { contorno: 0.6 });
  sol(bloco(P(xD - 1.6, -10, PT.z1 + 9), P(xD, 0, zFundo), 0.5, 1), rod, 'pintura', { contorno: 0.6 });
  sol(bloco(P(xD - 1.6, -10, zFrente), P(xD, 0, PT.z0 - 9), 0.5, 1), rod, 'pintura', { contorno: 0.6 });

  // ================= janela (parede do fundo) =================
  const ceu = manha > 0.5 ? '#bcd7ee' : 'url(#qCeu)';
  fundo.push({ pts: [P(J.x0, J.y0, zF - 0.1), P(J.x1, J.y0, zF - 0.1), P(J.x1, J.y1, zF - 0.1), P(J.x0, J.y1, zF - 0.1)], fill: ceu });
  if (manha < 0.5) {
    fundo.push({ pts: discoV(34, -178, zF - 0.15, 14, 24), fill: '#cfe0ff', extra: { opacity: 0.18 } });
    fundo.push({ pts: discoV(34, -178, zF - 0.16, 9, 24), fill: '#e9edf2' });
    fundo.push({ pts: discoV(31, -181, zF - 0.17, 2.2, 10), fill: '#c9cfd8' });
    fundo.push({ pts: discoV(37, -175, zF - 0.17, 1.4, 10), fill: '#c9cfd8' });
  }
  const galho = (x0: number, y0: number, x1: number, y1: number, w: number) => fundo.push({ pts: [P(x0, y0 - w, zF - 0.2), P(x1, y1 - w * 0.4, zF - 0.2), P(x1, y1 + w * 0.4, zF - 0.2), P(x0, y0 + w, zF - 0.2)], fill: '#05070c' });
  const bal = Math.sin(t * 1.3) * 1.5;
  galho(J.x0, -150, -10, -168 + bal, 3); galho(-10, -168 + bal, 25, -190 + bal, 1.6); galho(-30, -160, -5, -140 + bal, 1.2); galho(J.x0, -118, -35, -112 + bal, 2);
  for (let i = 0; i < 9; i++) { const x = -40 + semente(i + 300) * 70, y = -195 + semente(i + 310) * 40 + bal; fundo.push({ pts: [P(x, y, zF - 0.21), P(x + 4, y - 2, zF - 0.21), P(x + 6, y + 1, zF - 0.21), P(x + 2, y + 2.5, zF - 0.21)], fill: '#05070c' }); }
  // moldura da janela com profundidade (guarnição + caixilho + peitoril)
  const madJ = cc(226, 222, 214);
  sol(bloco(P(J.x0 - 10, J.y0 - 10, zF - 3), P(J.x1 + 10, J.y0, zF), 0.8, 2), madJ, 'pintura');
  sol(bloco(P(J.x0 - 10, J.y0, zF - 3), P(J.x0, J.y1, zF), 0.8, 2), madJ, 'pintura');
  sol(bloco(P(J.x1, J.y0, zF - 3), P(J.x1 + 10, J.y1, zF), 0.8, 2), madJ, 'pintura');
  sol(bloco(P(J.x0 - 14, J.y1, zF - 12), P(J.x1 + 14, J.y1 + 5, zF), 1.2, 2), cc(214, 210, 200), 'pintura');
  sol(bloco(P(J.x0 - 8, J.y1 + 5, zF - 2), P(J.x1 + 8, J.y1 + 12, zF), 0.6, 2), madJ, 'pintura');
  if (e.janelaAberta) {
    // duas folhas abertas para fora, vistas de quina no vão
    for (const [xa, xb] of [[J.x0, J.x0 + 5], [J.x1 - 5, J.x1]]) sol(bloco(P(xa, J.y0, zF - 1), P(xb, J.y1, zF + 0.5), 0.5, 1), cc(190, 186, 178), 'pintura', { contorno: 0.6 });
  } else {
    fundo.push({ pts: [P(J.x0, J.y0, zF - 0.4), P(J.x1, J.y0, zF - 0.4), P(J.x1, J.y1, zF - 0.4), P(J.x0, J.y1, zF - 0.4)], fill: 'url(#qVidro)' });
    for (const [xa, xb] of [[J.x0, J.x0 + 4], [-2.5, 2.5], [J.x1 - 4, J.x1]]) sol(bloco(P(xa, J.y0, zF - 2.4), P(xb, J.y1, zF - 0.4), 0.5, 1), madJ, 'pintura', { contorno: 0.6 });
    sol(bloco(P(J.x0, -152, zF - 2.4), P(J.x1, -148, zF - 0.4), 0.5, 1), madJ, 'pintura', { contorno: 0.6 });
    // trinco virado (fechado)
    sol(bloco(P(-3, -142, zF - 4), P(3, -128, zF - 2.3), 0.8, 2), [150, 150, 158], 'metal', { contorno: 0.6 });
    sol(torno(P(-1, -135, zF - 5), [[0, 1.2], [0.01, 1.2], [8, 1.0], [8.01, 0]], 10, 'x'), [176, 176, 182], 'metal', { contorno: 0.5 });
  }
  // varão com ponteiras e cortinas pregueadas (prismas em zigue-zague), que voam com o vento
  sol(torno(P(J.x0 - 46, -217, zF - 5), [[0, 0], [0.01, 1.3], [92 + 2 * 46 - 92, 1.3], [J.x1 - J.x0 + 92, 1.3], [J.x1 - J.x0 + 92.01, 0]], 10, 'x'), cc(110, 84, 62), 'madeira', { contorno: 0.6 });
  for (const xp of [J.x0 - 48, J.x1 + 48]) sol(esfera(P(xp, -217, zF - 5), 2.8, 4), cc(120, 92, 66), 'madeira', { contorno: 0.6 });
  for (const bk of [J.x0 - 38, J.x1 + 38]) sol(bloco(P(bk - 1, -219, zF - 6), P(bk + 1, -213, zF), 0.4, 1), cc(90, 70, 56), 'madeira', { contorno: 0.4 });
  const vento = e.janelaAberta ? (e.vento ?? 1) : 0;
  for (const lado of [-1, 1]) {
    const xb = lado < 0 ? J.x0 - 44 : J.x1 + 12; // borda externa da cortina (x crescente)
    const larg = 32, prega = 8;
    const n = Math.round(larg / prega) * 2;
    const contorno: Array<[number, number]> = [];
    for (let i = 0; i <= n; i++) contorno.push([xb + (larg * i) / n, zF - 4 - (i % 2 ? 2.6 : 0)]);
    for (let i = n; i >= 0; i--) contorno.push([xb + (larg * i) / n, zF - 4 - (i % 2 ? 2.6 : 0) + 0.8]);
    let m = prisma(contorno, -215, -96);
    if (vento > 0) m = deformar(m, (p) => {
      const u = (p.y + 215) / 119; // 0 no varão .. 1 na barra
      const ond = vento * (14 * Math.sin(t * 2.1 + u * 3 + lado) + 8 * Math.sin(t * 3.7 + u * 5 + p.x * 0.05)) * u;
      return P(p.x - lado * Math.max(0, ond) * 0.35 + lado * 0, p.y - Math.abs(ond) * 0.15 * u, p.z - Math.max(0, ond) * 1.1 - 6 * u * vento);
    });
    sol(m, cc(186, 198, 214), 'tecido', { contorno: 0.6, op: 0.93 });
  }

  // ================= porta (parede direita) =================
  const ab = e.porta ?? 0;
  const vaoLuz = luz > 0 ? `rgb(${Math.round(60 + 170 * luz)},${Math.round(40 + 130 * luz)},${Math.round(20 + 60 * luz)})` : '#050506';
  fundo.push({ pts: [P(xD - 0.3, PT.alt, PT.z1), P(xD - 0.3, PT.alt, PT.z0), P(xD - 0.3, 0, PT.z0), P(xD - 0.3, 0, PT.z1)], fill: vaoLuz });
  if (luz > 0) { // corredor: parede do outro lado e piso iluminados (visto quando a porta abre)
    fundo.push({ pts: [P(xD - 0.32, PT.alt, PT.z1), P(xD - 0.32, PT.alt, PT.z0), P(xD - 0.32, -150, PT.z0), P(xD - 0.32, -150, PT.z1)], fill: '#000', extra: { opacity: 0.25 } });
    fundo.push({ pts: [P(xD - 0.32, -8, PT.z1), P(xD - 0.32, -8, PT.z0), P(xD - 0.32, 0, PT.z0), P(xD - 0.32, 0, PT.z1)], fill: '#000', extra: { opacity: 0.35 } });
  }
  // guarnição (batente) com espessura
  const gua = cc(226, 222, 214);
  sol(bloco(P(xD - 2.5, PT.alt - 9, PT.z0 - 9), P(xD, PT.alt, PT.z1 + 9), 0.6, 2), gua, 'pintura');
  sol(bloco(P(xD - 2.5, PT.alt, PT.z0 - 9), P(xD, 0, PT.z0 - 0.5), 0.6, 2), gua, 'pintura');
  sol(bloco(P(xD - 2.5, PT.alt, PT.z1 + 0.5), P(xD, 0, PT.z1 + 9), 0.6, 2), gua, 'pintura');
  // folha: madeira maciça com espessura, almofadas em relevo, maçaneta com espelho, dobradiças
  const ang = ab * Math.PI / 2;
  const gira = (m: Malha) => girarY(m, xD, PT.z0, ang);
  const madP = cc(150, 118, 92);
  sol(gira(bloco(P(xD - 4.5, PT.alt + 1, PT.z0 + 0.5), P(xD - 0.6, -1.2, PT.z1 - 0.5), 0.6, 2)), madP, 'madeira');
  for (const [ya, yb] of [[-192, -118], [-104, -14]]) {
    sol(gira(bloco(P(xD - 5.6, ya, PT.z0 + 12), P(xD - 4.4, yb, PT.z1 - 12), 1.0, 2)), cc(136, 106, 84), 'madeira', { contorno: 0.5 });
    sol(gira(bloco(P(xD - 6.2, ya + 6, PT.z0 + 18), P(xD - 5.5, yb - 6, PT.z1 - 18), 0.6, 2)), cc(156, 124, 98), 'madeira', { contorno: 0.4 });
  }
  const zMac = PT.z1 - 7;
  sol(gira(torno(P(xD - 4.5, -100, zMac), [[0, 3.2], [-0.8, 3.0], [-1.0, 1.0], [-3.6, 0.9], [-4.4, 2.6], [-6.2, 2.4], [-6.6, 0]], 14, 'x')), [212, 186, 120], 'metal', { contorno: 0.6 });
  for (const y of [-180, -30]) sol(gira(torno(P(xD - 4.2, y - 6, PT.z0 + 0.3), [[0, 0.9], [12, 0.9]], 8, 'y')), [120, 110, 96], 'metal', { contorno: 0.4 });
  // fresta de luz embaixo da porta (e o leque de luz quando a porta abre)
  if (luz > 0.01) {
    const s = e.sombras ?? 0;
    fundo.push({ pts: [P(xD - 1, -0.2, PT.z0), P(xD - 1, -0.2, PT.z1), P(xD - 60, -0.2, PT.z1 + 15), P(xD - 60, -0.2, PT.z0 - 15)], fill: 'url(#qFresta)', extra: { opacity: luz } });
    if (s > 0.01) for (const zc of [-12, 24]) {
      for (const dz of [-5, 5]) fundo.push({ pts: [P(xD - 0.5, -0.25, zc + dz - 3), P(xD - 0.5, -0.25, zc + dz + 3), P(xD - 50, -0.25, zc + dz * 1.6 + 3), P(xD - 50, -0.25, zc + dz * 1.6 - 3)], fill: '#000', extra: { opacity: 0.85 * s * luz } });
    }
    const b = bordaPorta(ab);
    if (ab > 0.005) fundo.push({ pts: [P(xD - 1, -0.3, b.z), P(xD - 1, -0.3, PT.z1), P(xD - 260, -0.3, PT.z1 + 120 * ab + 40), P(xD - 260, -0.3, b.z + 30 * ab)], fill: 'url(#qLeque)', extra: { opacity: luz } });
  }
  // interruptor (espelho com tecla) e pôster de foguete na parede direita
  sol(bloco(P(xD - 1.2, -122, PT.z1 + 13), P(xD, -106, PT.z1 + 22), 0.5, 1), cc(232, 228, 220), 'plastico', { contorno: 0.5 });
  sol(bloco(P(xD - 2, -117, PT.z1 + 16), P(xD - 1.1, -111, PT.z1 + 19), 0.3, 1), cc(214, 210, 202), 'plastico', { contorno: 0.4 });
  fundo.push({ pts: [P(xD - 0.4, -200, 110), P(xD - 0.4, -200, 170), P(xD - 0.4, -120, 170), P(xD - 0.4, -120, 110)], fill: c(30, 40, 80) });
  fundo.push({ pts: [P(xD - 0.5, -190, 140), P(xD - 0.5, -170, 147), P(xD - 0.5, -140, 147), P(xD - 0.5, -140, 133), P(xD - 0.5, -170, 133)], fill: c(220, 220, 225) });
  fundo.push({ pts: [P(xD - 0.55, -170, 140), P(xD - 0.55, -166, 143), P(xD - 0.55, -162, 140), P(xD - 0.55, -166, 137)], fill: c(80, 150, 230) });
  fundo.push({ pts: [P(xD - 0.6, -140, 137), P(xD - 0.6, -140, 143), P(xD - 0.6, -128, 140)], fill: c(240, 140, 40) });
  for (let i = 0; i < 6; i++) fundo.push({ pts: discoV(0, 0, 0, 0.8, 5).map((p) => P(xD - 0.5, -195 + semente(i + 70) * 60 + p.y, 115 + semente(i + 80) * 50 + p.x)), fill: '#fff' });
  for (const [y, z] of [[-201, 108], [-201, 172], [-119, 108], [-119, 172]]) sol(esfera(P(xD - 0.6, y, z), 1.1, 3), [200, 60, 60], 'plastico', { contorno: 0.3, quinas: false });

  // ================= cama (parede esquerda) =================
  const det: Quad[] = [];
  const caixas: Caixa[] = [];
  const madC = cc(132, 92, 64), madC2 = cc(118, 82, 58);
  det.push({ pts: [P(C.x0 - 4, -0.2, C.z0 - 6), P(C.x1 + 6, -0.2, C.z0 - 6), P(C.x1 + 6, -0.2, C.z1 + 6), P(C.x0 - 4, -0.2, C.z1 + 6)], fill: 'url(#qSobCama)' });   // escuro embaixo da cama
  // cabeceira: painel com topo arredondado entre dois pés torneados com pinha
  const pe = (x: number, z: number, alt: number) => torno(P(x, -alt, z), [[0, 0], [-0.01, 2.2], [-3, 3.2], [-6, 2.2], [-8, 2.4], [-9, 3.2], [-12, 3.2], [-13, 2.5], [-alt * 0.5 + 8, 2.4], [-alt * 0.5 + 6, 3.0], [-alt * 0.5 + 4, 2.4], [-alt + 4, 2.6], [-alt, 2.0], [-alt + 0.01, 0]].map(([a, r]) => [-a, r] as [number, number]), 12);
  sol(bloco(P(xE + 1, -94, C.z0 + 1), P(xE + 6, -8, C.z1 - 1), 1.2, 2), madC, 'madeira');
  sol(almofada(P(xE + 0.6, -104, C.z0 + 2), P(xE + 6.6, -88, C.z1 - 2), 0.15, 4), madC2, 'madeira');
  for (const z of [C.z0, C.z1]) sol(pe(xE + 4, z, 110), madC2, 'madeira', { apoio: 0, sombraR: 3 });
  // peseira baixa com pés torneados
  sol(bloco(P(C.x1 - 5.5, -70, C.z0 + 1), P(C.x1 - 1, -24, C.z1 - 1), 1.0, 2), madC, 'madeira');
  for (const z of [C.z0, C.z1]) sol(pe(C.x1 - 3, z, 78), madC2, 'madeira', { apoio: 0, sombraR: 3 });
  // laterais do estrado
  sol(bloco(P(C.x0 + 2, -44, C.z0 - 2), P(C.x1 - 5, -28, C.z0 + 2.5), 0.8, 2), madC, 'madeira');
  sol(bloco(P(C.x0 + 2, -44, C.z1 - 2.5), P(C.x1 - 5, -28, C.z1 + 2), 0.8, 2), madC, 'madeira');
  caixas.push({ min: P(C.x0, -42, C.z0 + 2.5), max: P(C.x1 - 6, -30, C.z1 - 2.5), cor: cc(90, 66, 50), sombra: false, id: 'estrado' });
  // colchão estofado com lençol
  const lencol = manha > 0.5 ? cc(232, 232, 236) : cc(214, 216, 224);
  sol(bloco(P(C.x0 + 2, -60, C.z0 + 1), P(C.x1 - 6, -42, C.z1 - 1), 5, 3), lencol, 'tecido');
  // travesseiro estufado
  sol(almofada(P(C.x0 + 4, C.topo - 14, C.z0 + 14), P(C.x0 + 32, C.topo - 1, C.z1 - 14), 0.4, 6), cc(236, 236, 240), 'tecido');
  // cobertor: manta grossa com dobras, aba caindo pelo lado da frente e volume das pernas embaixo
  const afasta = e.cobertaAfastada ?? 0;
  const cx0 = C.x0 + 34 + 56 * afasta;   // afastado: o cobertor foi empurrado para o pé da cama
  const corCob = cc(64, 104, 168);
  const pernas = e.pernasCoberta;
  let cob = bloco(P(cx0, C.topo - 5, C.z0 - 1), P(C.x1 - 4, C.topo + 2, C.z1 + 1), 2.5, 4);
  cob = deformar(cob, (p) => {
    let y = p.y;
    if (p.y < C.topo - 1) {
      y += 1.6 * Math.sin(p.x * 0.11 + 1.3) * Math.sin(p.z * 0.07) + 1.2 * Math.sin(p.z * 0.19 + p.x * 0.03);
      if (pernas) for (const dz of [-7, 7]) { const dzz = p.z - (pernas.z + dz), dx = p.x - pernas.x; if (dx > 0 && dx < 70) y -= 9 * Math.exp(-(dzz * dzz) / 40) * Math.min(1, dx / 15) * (1 - Math.pow(dx / 70, 4)); }
    }
    return P(p.x, y, p.z);
  });
  sol(cob, corCob, 'tecido');
  // aba do cobertor caindo pela lateral da frente, com barra ondulada
  let aba = bloco(P(cx0 + 1, C.topo, C.z0 - 3.2), P(C.x1 - 5, C.topo + 30, C.z0 - 0.6), 0.8, 2);
  aba = deformar(aba, (p) => { const u = (p.y - C.topo) / 30; return P(p.x, p.y + u * 3 * Math.sin(p.x * 0.18), p.z - u * 2.2 * (0.5 + 0.5 * Math.sin(p.x * 0.23 + 0.7))); });
  sol(aba, cc(58, 94, 154), 'tecido', { contorno: 0.7 });
  // estrelas amarelas bordadas no cobertor (decalques levemente acima da superfície)
  for (let i = 0; i < 7; i++) {
    const x = cx0 + 10 + semente(i + 200) * (C.x1 - cx0 - 20), z = C.z0 + 12 + semente(i + 210) * 70, r = 3.2;
    det.push({ pts: Array.from({ length: 10 }, (_, j) => { const a = (j / 10) * Math.PI * 2 + 0.3, rr = j % 2 ? r * 0.45 : r; return P(x + Math.cos(a) * rr, C.topo - 7.8, z + Math.sin(a) * rr); }), fill: c(240, 206, 92), extra: { opacity: 0.85 } });
  }
  // ursinho de pelúcia sentado no pé da cama, olhando para o quarto
  const ux = C.x1 - 22, uz = C.z1 - 22, uy = C.topo - 4;
  const urso = cc(156, 104, 64), focinho = cc(214, 176, 130);
  sol(esfera(P(ux, uy - 8, uz), P(7, 8.5, 6), 5), urso, 'tecido');
  for (const s of [-1, 1]) { sol(esfera(P(ux + s * 5, uy - 2, uz - 5), P(3, 3, 4.5), 4), urso, 'tecido'); sol(esfera(P(ux + s * 7.5, uy - 10, uz - 1), P(2.6, 4.6, 2.6), 4), urso, 'tecido'); }
  sol(esfera(P(ux, uy - 21, uz), 6.2, 5), urso, 'tecido');
  for (const s of [-1, 1]) sol(esfera(P(ux + s * 4.6, uy - 26.5, uz + 0.5), P(2.4, 2.4, 1.4), 4), urso, 'tecido');
  sol(esfera(P(ux, uy - 19.5, uz - 5.2), P(2.8, 2.1, 1.8), 4), focinho, 'tecido', { contorno: 0.5 });
  sol(esfera(P(ux, uy - 20.6, uz - 6.9), P(0.9, 0.6, 0.5), 3), [20, 16, 14], 'plastico', { contorno: 0, quinas: false });
  for (const s of [-1, 1]) sol(esfera(P(ux + s * 2.3, uy - 22.6, uz - 5.4), 0.7, 3), [12, 12, 14], 'plastico', { contorno: 0, quinas: false });
  // prateleira acima da cama com mãos-francesas, livros com lombada e um foguete de brinquedo
  sol(bloco(P(xE, -153, 132), P(xE + 19, -148, 208), 0.6, 2), madC, 'madeira');
  for (const z of [140, 200]) sol(deformar(bloco(P(xE, -148, z - 1), P(xE + 15, -136, z + 1), 0.3, 1), (p) => P(xE + (p.x - xE) * (1 - ((p.y + 148) / 12) * 0.8), p.y, p.z)), madC2, 'madeira', { contorno: 0.5 });   // mãos-francesas (triangulares)
  const coresLivro: RGB[] = [[170, 50, 50], [50, 90, 160], [220, 180, 60], [60, 140, 80], [140, 80, 160], [230, 120, 40]];
  for (let i = 0; i < 6; i++) {
    const h = 16 + 6 * semente(i + 3), z0 = 138 + i * 6.2, inc = i === 5 ? 0.25 : 0;
    let m = bloco(P(xE + 2, -153 - h, z0), P(xE + 15, -153, z0 + 5.4), 0.5, 1);
    if (inc) m = deformar(m, (p) => P(p.x, p.y, p.z + (p.y + 153) * -inc));
    const cl = coresLivro[i];
    sol(m, cc(cl[0], cl[1], cl[2]), 'papel', { contorno: 0.5 });
    // faixas na lombada
    det.push({ pts: [P(xE + 15.1, -153 - h + 3, z0 + 0.5), P(xE + 15.1, -153 - h + 3, z0 + 4.9), P(xE + 15.1, -153 - h + 4.2, z0 + 4.9), P(xE + 15.1, -153 - h + 4.2, z0 + 0.5)], fill: '#f1e3b0', extra: { opacity: 0.8 } });
    det.push({ pts: [P(xE + 15.1, -157, z0 + 0.5), P(xE + 15.1, -157, z0 + 4.9), P(xE + 15.1, -155.8, z0 + 4.9), P(xE + 15.1, -155.8, z0 + 0.5)], fill: '#f1e3b0', extra: { opacity: 0.8 } });
  }
  // foguete: corpo torneado, bico vermelho e aletas
  sol(torno(P(xE + 9, -153, 190), [[-28, 0], [-27.9, 0.4], [-24, 2.4], [-20, 3.4], [-8, 3.6], [-2, 3.0], [0, 2.6], [0.01, 0]], 12), cc(226, 226, 232), 'metal', { contorno: 0.6 });
  sol(torno(P(xE + 9, -153, 190), [[-28, 0], [-27.9, 0.4], [-24.5, 2.3], [-23, 2.9], [-22.99, 0]], 12), cc(210, 56, 50), 'plastico', { contorno: 0.6 });
  for (const s of [-1, 1]) sol(prisma([[xE + 8.6, 190 + s * 3], [xE + 9.4, 190 + s * 3], [xE + 9.4, 190 + s * 7], [xE + 8.6, 190 + s * 7]], -160, -153), cc(210, 56, 50), 'plastico', { contorno: 0.5 });
  sol(torno(P(xE + 12.4, -165, 190), [[0, 1.4], [0.6, 1.4]], 10, 'x'), [70, 140, 220], 'plastico', { contorno: 0.4 });
  // desenho da família colado na parede acima da cabeceira (mãe, pai, ele, corações), com fita
  fundo.push({ pts: [P(xE + 0.4, -215, 150), P(xE + 0.4, -215, 195), P(xE + 0.4, -172, 195), P(xE + 0.4, -172, 150)], fill: c(240, 238, 228) });
  for (const [z0, h] of [[158, 30], [172, 26], [185, 16]]) fundo.push({ pts: [P(xE + 0.5, -178 - h, z0), P(xE + 0.5, -178 - h, z0 + 1.2), P(xE + 0.5, -178, z0 + 1.2), P(xE + 0.5, -178, z0)], fill: '#222' });
  for (const z0 of [165, 180]) fundo.push({ pts: [P(xE + 0.5, -206, z0), P(xE + 0.5, -209, z0 + 2), P(xE + 0.5, -206, z0 + 4), P(xE + 0.5, -201, z0 + 2)], fill: '#d23' });
  for (const z0 of [148, 190]) fundo.push({ pts: [P(xE + 0.6, -217, z0), P(xE + 0.6, -217, z0 + 7), P(xE + 0.6, -212, z0 + 7), P(xE + 0.6, -212, z0)], fill: '#e8e0b0', extra: { opacity: 0.7 } });

  // ================= criado-mudo com gaveta, despertador e abajur =================
  const madN = cc(156, 114, 82);
  sol(bloco(P(CR.x0 + 1, CR.alt + 2.5, CR.z0 + 1), P(CR.x1 - 1, -7, CR.z1 - 1), 1.2, 2), madN, 'madeira');
  sol(bloco(P(CR.x0, CR.alt, CR.z0 - 1), P(CR.x1 + 1.5, CR.alt + 3, CR.z1 + 1), 1.0, 2), cc(168, 124, 90), 'madeira');
  for (const [x, z] of [[CR.x0 + 3, CR.z0 + 3], [CR.x1 - 3, CR.z0 + 3], [CR.x1 - 3, CR.z1 - 3], [CR.x0 + 3, CR.z1 - 3]]) sol(torno(P(x, -7, z), [[0, 2.0], [4, 1.5], [7, 1.1], [7.01, 0]], 8), cc(110, 78, 56), 'madeira', { apoio: 0, sombraR: 2, contorno: 0.5 });
  sol(bloco(P(CR.x1 - 1, -42, CR.z0 + 4), P(CR.x1 + 0.6, -24, CR.z1 - 4), 0.8, 2), cc(146, 106, 76), 'madeira', { contorno: 0.6 });
  sol(torno(P(CR.x1 + 0.6, -33, (CR.z0 + CR.z1) / 2), [[0, 1.0], [1.2, 0.8], [2.2, 1.6], [3, 1.4], [3.01, 0]], 10, 'x'), [206, 182, 120], 'metal', { contorno: 0.5 });
  // despertador digital: corpo arredondado, visor escuro, pezinhos
  sol(bloco(P(-177, -61, 80), P(-163, -50.5, 90), 2.2, 3), [30, 30, 36], 'plastico', { apoio: CR.alt, sombraR: 2 });
  sol(bloco(P(-175.5, -59, 79.4), P(-164.5, -52.5, 80.2), 0.6, 1), [8, 6, 8], 'plastico', { contorno: 0.3 });
  // abajur: base torneada, haste, cúpula em tronco de cone (acesa = emissiva)
  const abj = e.abajur ?? 0;
  sol(torno(P(-188, CR.alt, 101), [[-0.01, 0], [0, 6.5], [-1.6, 6.4], [-3.2, 4.0], [-4.0, 1.5], [-27, 1.0], [-27.01, 0]].map(([a, r]) => [a, r] as [number, number]), 14), cc(206, 204, 200), 'ceramica', { apoio: CR.alt, sombraR: 2 });
  sol(torno(P(-188, -100, 101), [[0, 6.5], [0.5, 6.8], [20, 12.5], [20.5, 12.2]], 16), abj > 0.5 ? [255, 214, 150] : cc(232, 204, 156), 'tecido', { emissivo: 0.6 * abj, contorno: 0.7 });
  // copinho de canetas e a caneta azul dos corações
  sol(torno(P(-183, CR.alt, 80), [[0, 3.4], [-0.01, 3.4], [-7, 3.6], [-7.01, 0]].map(([a, r]) => [a, r] as [number, number]), 12), cc(220, 80, 70), 'ceramica', { apoio: CR.alt, sombraR: 1.5, contorno: 0.6 });
  sol(torno(P(-184, -64, 79), [[0, 0.55], [9, 0.55], [9.01, 0]], 6), [40, 80, 200], 'plastico', { contorno: 0.3 });
  sol(torno(P(-181.5, -63, 81), [[0, 0.55], [8, 0.55], [8.01, 0]], 6), [220, 200, 60], 'plastico', { contorno: 0.3 });

  // ================= parede da frente: guarda-roupa e escrivaninha =================
  const madG = cc(176, 154, 124);
  sol(bloco(P(-196, -186, zFrente), P(-110, -6, zFrente + 55), 1.2, 2), madG, 'madeira', { apoio: 0, sombraR: 4 });
  sol(bloco(P(-199, -194, zFrente), P(-107, -186, zFrente + 58), 1.0, 2), cc(160, 140, 112), 'madeira');   // cornija
  sol(bloco(P(-195, -6, zFrente), P(-111, 0, zFrente + 53), 0.6, 1), cc(120, 100, 80), 'madeira', { contorno: 0.6 });    // rodapé do móvel
  for (const [xa, xb] of [[-193, -154], [-152, -113]]) {
    sol(bloco(P(xa, -183, zFrente + 55), P(xb, -10, zFrente + 56.4), 0.8, 2), cc(184, 162, 132), 'madeira', { contorno: 0.6 });
    sol(bloco(P(xa + 5, -176, zFrente + 56.2), P(xb - 5, -112, zFrente + 57.2), 0.6, 1), cc(170, 148, 120), 'madeira', { contorno: 0.4 });
    sol(bloco(P(xa + 5, -100, zFrente + 56.2), P(xb - 5, -18, zFrente + 57.2), 0.6, 1), cc(170, 148, 120), 'madeira', { contorno: 0.4 });
  }
  for (const x of [-158, -148]) sol(torno(P(x, -110, zFrente + 56.4), [[0, 0.9], [2.0, 0.7], [2.8, 1.5], [3.4, 1.4], [3.41, 0]], 10, 'z'), [206, 182, 120], 'metal', { contorno: 0.5 });
  // escrivaninha: tampo, gaveta e pernas torneadas
  const madE = cc(206, 206, 212);
  sol(bloco(P(68, -75, zFrente), P(177, -70, zFrente + 62), 1.0, 2), madE, 'pintura', { apoio: null });
  sol(bloco(P(76, -70, zFrente + 2), P(169, -58, zFrente + 56), 0.8, 2), cc(196, 196, 204), 'pintura', { contorno: 0.6 });
  sol(bloco(P(100, -68, zFrente + 56), P(146, -60, zFrente + 57.2), 0.5, 1), cc(214, 214, 220), 'pintura', { contorno: 0.4 });
  sol(torno(P(123, -64, zFrente + 57.2), [[0, 0.8], [1.6, 0.7], [2.4, 1.3], [2.9, 1.2], [2.91, 0]], 10, 'z'), [180, 180, 190], 'metal', { contorno: 0.4 });
  for (const [x, z] of [[73, zFrente + 4], [172, zFrente + 4], [73, zFrente + 57], [172, zFrente + 57]]) sol(torno(P(x, -70, z), [[0, 2.2], [40, 1.8], [70, 1.4], [70.01, 0]], 8), cc(186, 186, 194), 'pintura', { apoio: 0, sombraR: 2, contorno: 0.5 });
  // cadeira vermelha de plástico
  const cad = cc(214, 60, 58);
  sol(bloco(P(104, -47, zFrente + 70), P(146, -42, zFrente + 106), 2.2, 2), cad, 'plastico', { apoio: null });
  sol(bloco(P(105, -100, zFrente + 101), P(145, -50, zFrente + 106), 2.4, 2), cad, 'plastico');
  for (const [x, z] of [[108, zFrente + 73], [142, zFrente + 73], [142, zFrente + 103], [108, zFrente + 103]]) sol(torno(P(x, -42, z), [[0, 1.4], [42, 1.2], [42.01, 0]], 8), [96, 96, 104], 'metal', { apoio: 0, sombraR: 2, contorno: 0.5 });
  // em cima da mesa: luminária de braço, pilha de livros, caderno aberto
  sol(torno(P(153, -75, zFrente + 11), [[-0.01, 0], [0, 5], [-1.5, 4.8], [-2, 1.0], [-2.01, 0]].map(([a, r]) => [a, r] as [number, number]), 12), [40, 40, 46], 'metal', { apoio: -75, sombraR: 2 });
  sol(bloco(P(152, -112, zFrente + 10), P(154, -77, zFrente + 12), 0.8, 1), [46, 46, 52], 'metal', { contorno: 0.5 });
  sol(torno(P(152, -112, zFrente + 18), [[0, 1.2], [3, 4], [8, 7.5], [8.4, 7.4]], 14, 'y'), cc(60, 160, 140), 'metal', { contorno: 0.7 });
  for (let i = 0; i < 3; i++) { const cl = coresLivro[(i + 2) % 6]; sol(bloco(P(80 + i, -80 - i * 4.2, zFrente + 10 + i * 0.6), P(110 - i * 2, -75 - i * 4.2, zFrente + 30 - i), 0.6, 1), cc(cl[0], cl[1], cl[2]), 'papel', { contorno: 0.5, apoio: i === 0 ? -75 : null }); }
  det.push({ pts: [P(112, -75.3, zFrente + 20), P(138, -75.3, zFrente + 18), P(140, -75.3, zFrente + 40), P(114, -75.3, zFrente + 42)], fill: c(245, 245, 240) });
  for (let i = 0; i < 5; i++) det.push({ pts: [P(116, -75.4, zFrente + 24 + i * 3.5), P(136, -75.4, zFrente + 22.5 + i * 3.5), P(136, -75.4, zFrente + 22.9 + i * 3.5), P(116, -75.4, zFrente + 24.4 + i * 3.5)], fill: '#7fa0d8', extra: { opacity: 0.6 } });
  // quadrinhos/desenhos na parede da frente
  for (const [x, y, w, h, cor] of [[80, -190, 40, 50, [230, 120, 60]], [130, -200, 36, 44, [80, 160, 220]], [-60, -200, 50, 60, [120, 200, 120]]] as [number, number, number, number, RGB][]) {
    sol(bloco(P(x, y, zFrente), P(x + w, y + h, zFrente + 1.6), 0.4, 1), cc(70, 54, 42), 'madeira', { contorno: 0.6 });
    fundo.push({ pts: [P(x + w - 3, y + 3, zFr + 1.5), P(x + 3, y + 3, zFr + 1.5), P(x + 3, y + h - 3, zFr + 1.5), P(x + w - 3, y + h - 3, zFr + 1.5)], fill: c(240, 238, 228) });
    fundo.push({ pts: [P(x + w - 7, y + 7, zFr + 1.6), P(x + 7, y + 7, zFr + 1.6), P(x + 7, y + h - 7, zFr + 1.6), P(x + w - 7, y + h - 7, zFr + 1.6)], fill: c(...cor), extra: { opacity: 0.5 } });
  }

  // ================= tapete, brinquedos, luminária =================
  // tapete com borda e franja
  fundo.push({ pts: [P(-62, -0.3, -82), P(112, -0.3, -82), P(112, -0.3, 92), P(-62, -0.3, 92)], fill: c(70, 112, 96) });
  fundo.push({ pts: [P(-56, -0.32, -76), P(106, -0.32, -76), P(106, -0.32, 86), P(-56, -0.32, 86)], fill: c(90, 140, 120) });
  for (let i = 0; i < 5; i++) fundo.push({ pts: [P(-48 + i * 32, -0.35, -68), P(-36 + i * 32, -0.35, -68), P(-36 + i * 32, -0.35, 78), P(-48 + i * 32, -0.35, 78)], fill: c(230, 210, 120), extra: { opacity: 0.45 } });
  for (let x = -60; x <= 110; x += 4) for (const [z0, z1] of [[-88, -82], [92, 98]]) fundo.push({ pts: [P(x, -0.31, z0), P(x + 1, -0.31, z0), P(x + 1, -0.31, z1), P(x, -0.31, z1)], fill: c(200, 196, 170), extra: { opacity: 0.7 } });
  // baú de brinquedos com tampa, ferragens e um patinho
  sol(bloco(P(105, -46, 196), P(175, 0, 236), 2.0, 2), cc(200, 70, 60), 'madeira', { apoio: 0, sombraR: 4 });
  sol(bloco(P(103, -53, 194), P(177, -46, 238), 2.4, 2), cc(222, 92, 72), 'madeira');
  for (const x of [112, 168]) sol(bloco(P(x - 2.5, -50, 193.4), P(x + 2.5, -30, 195.6), 0.5, 1), [190, 170, 110], 'metal', { contorno: 0.4 });
  sol(esfera(P(140, -60, 215), P(7, 6.5, 6), 5), cc(244, 206, 60), 'plastico', { apoio: -53, sombraR: 2 });
  sol(esfera(P(140, -71, 211), 4.6, 5), cc(244, 206, 60), 'plastico');
  sol(esfera(P(140, -70, 206.2), P(2.6, 1.0, 2.2), 3), cc(240, 140, 40), 'plastico', { contorno: 0.4 });
  // carrinho com rodas
  sol(bloco(P(20, -11, -30), P(44, -4, -18), 2.0, 2), cc(220, 60, 60), 'plastico', { apoio: 0, sombraR: 2 });
  sol(bloco(P(26, -16, -28.5), P(38, -10, -19.5), 2.2, 2), cc(200, 220, 236), 'plastico', { contorno: 0.6 });
  for (const x of [25, 39]) sol(torno(P(x, -3.2, -31.5), [[0, 3.2], [15, 3.2]], 12, 'z'), [22, 22, 26], 'plastico', { contorno: 0.5 });
  // bola com gomos
  sol(esfera(P(70, -10, 40), 10, 6), cc(240, 150, 60), 'plastico', { apoio: 0, sombraR: 1 });
  for (const s of [-1, 1]) det.push({ pts: Array.from({ length: 12 }, (_, i) => { const a = (i / 11) * Math.PI - Math.PI / 2; return P(70 + s * 3 + Math.cos(a) * 9.6 * 0.3 * s, -10 + Math.sin(a) * 10.1, 40 - Math.cos(a) * 9.4); }), fill: c(250, 236, 210), extra: { opacity: 0.9 } });
  // livro de colorir aberto no chão com lápis
  sol(bloco(P(-30, -2.4, 30), P(-4, 0, 46), 0.4, 1), cc(40, 90, 200), 'papel', { apoio: 0, sombraR: 1, contorno: 0.5 });
  det.push({ pts: [P(-28, -2.5, 31.5), P(-6, -2.5, 31.5), P(-6, -2.5, 44.5), P(-28, -2.5, 44.5)], fill: c(246, 244, 236) });
  sol(torno(P(-2, -1, 36), [[0, 0.6], [12, 0.6], [13.5, 0.1]], 6, 'x'), [60, 160, 90], 'plastico', { contorno: 0.3 });
  // luminária de teto (apagada): plafon em cúpula
  sol(torno(P(0, teto, 0), [[0, 0], [0.01, 22], [3, 22], [8, 16], [9, 0.01]], 18), cc(214, 210, 200), 'ceramica', { contorno: 0.6 });

  // ================= luz da lua no piso (o vão da janela projetado) =================
  if (manha < 0.5) {
    const noChao = (x: number, y: number) => { const tt = -y / LUA.y; return P(x + LUA.x * tt, -0.4, zF + LUA.z * tt); };
    const vidros = e.janelaAberta ? [[J.x0 + 5, J.x1 - 5, J.y0, J.y1]] : [[J.x0 + 4, -2.5, J.y0, -152], [2.5, J.x1 - 4, J.y0, -152], [J.x0 + 4, -2.5, -148, J.y1], [2.5, J.x1 - 4, -148, J.y1]];
    for (const [xa, xb, ya, yb] of vidros) fundo.push({ pts: [noChao(xa, ya), noChao(xb, ya), noChao(xb, yb), noChao(xa, yb)], fill: 'url(#qLuar)', extra: { style: { mixBlendMode: 'screen' } } });
  }

  const luzes: Luzes = {
    chave: LUA,
    corChave: manha > 0.5 ? [1.05, 0.98, 0.88] : [0.82, 0.9, 1.12],
    preench: normV(P(-1, 0.25, 0.1)),
    corPreench: luz > 0.05 ? [0.85 * luz + 0.25, 0.55 * luz + 0.25, 0.25 * luz + 0.3] : [0.22, 0.22, 0.3],
    amb: manha > 0.5 ? 0.55 : 0.36,
  };
  return { fundo, caixas, detalhes: det, solidos: S, luzes };
};

export type QuartoProps = EstadoQuarto & { cam: Cam; t: number; atores?: Ator3D[]; frente?: React.ReactNode };

export const Quarto: React.FC<QuartoProps> = (props) => {
  const { cam, t, atores = [], frente } = props;
  const m = mundoQuarto(props, t);
  const k = tom(props);
  const luz = props.luzCorredor ?? 0, manha = props.manha ?? 0;
  const relogio = props.relogio ?? '02:59';
  const rel = proj(cam, P(-170, -55.8, 79.3));
  const ab = proj(cam, P(-188, -90, 101));
  const jan = proj(cam, P(0, -150, 230));
  const porta = proj(cam, P(195, -2, 5));
  return (
    <svg width={cam.W} height={cam.H} style={{ position: 'absolute' }}>
      <defs>
        <linearGradient id="qParedeF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={rgb([62 * k[0], 70 * k[1], 96 * k[2]])} /><stop offset="0.7" stopColor={rgb([88 * k[0], 96 * k[1], 122 * k[2]])} /><stop offset="1" stopColor={rgb([70 * k[0], 76 * k[1], 100 * k[2]])} /></linearGradient>
        <linearGradient id="qParedeE" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={rgb([40 * k[0], 46 * k[1], 66 * k[2]])} /><stop offset="1" stopColor={rgb([78 * k[0], 86 * k[1], 112 * k[2]])} /></linearGradient>
        <linearGradient id="qParedeD" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stopColor={rgb([38 * k[0], 44 * k[1], 62 * k[2]])} /><stop offset="1" stopColor={rgb([72 * k[0], 80 * k[1], 104 * k[2]])} /></linearGradient>
        <linearGradient id="qPiso" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor={rgb([66 * k[0], 48 * k[1], 36 * k[2]])} /><stop offset="1" stopColor={rgb([112 * k[0], 84 * k[1], 62 * k[2]])} /></linearGradient>
        <linearGradient id="qCeu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0c1430" /><stop offset="1" stopColor="#2a3a62" /></linearGradient>
        <linearGradient id="qVidro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#cfe0f0" stopOpacity="0.16" /><stop offset="0.45" stopColor="#cfe0f0" stopOpacity="0.03" /><stop offset="0.5" stopColor="#ffffff" stopOpacity="0.14" /><stop offset="0.56" stopColor="#cfe0f0" stopOpacity="0.02" /><stop offset="1" stopColor="#000" stopOpacity="0.2" /></linearGradient>
        <linearGradient id="qFresta" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#ffd08a" stopOpacity="0" /><stop offset="0.75" stopColor="#ffc070" stopOpacity="0.35" /><stop offset="1" stopColor="#ffe2a8" stopOpacity="0.95" /></linearGradient>
        <linearGradient id="qLeque" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#ffcf8a" stopOpacity="0" /><stop offset="1" stopColor="#ffcf8a" stopOpacity="0.55" /></linearGradient>
        <radialGradient id="qLuar" cx="0.5" cy="0.5" r="0.7"><stop offset="0" stopColor="#a9c2ff" stopOpacity="0.30" /><stop offset="1" stopColor="#a9c2ff" stopOpacity="0.08" /></radialGradient>
        <radialGradient id="qSobCama" cx="0.5" cy="0.5" r="0.6"><stop offset="0" stopColor="#000" stopOpacity="0.8" /><stop offset="0.75" stopColor="#000" stopOpacity="0.55" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
        <linearGradient id="qOclZ" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity="0.45" /></linearGradient>
        <linearGradient id="qOclXE" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity="0.45" /></linearGradient>
        <linearGradient id="qOclXD" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity="0.45" /></linearGradient>
        <linearGradient id="qOclTeto" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#000" stopOpacity="0.45" /><stop offset="1" stopColor="#000" stopOpacity="0" /></linearGradient>
        <radialGradient id="qLua" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#9fb8ff" stopOpacity="0.28" /><stop offset="1" stopColor="#9fb8ff" stopOpacity="0" /></radialGradient>
        <radialGradient id="qAbajur" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#ffd9a0" stopOpacity="0.6" /><stop offset="1" stopColor="#ff9d4a" stopOpacity="0" /></radialGradient>
        <radialGradient id="qPorta" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#ffcf8a" stopOpacity="0.35" /><stop offset="1" stopColor="#ffcf8a" stopOpacity="0" /></radialGradient>
        <filter id="qRebo" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="5" /><feColorMatrix values="0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0.9 -0.35" /></filter>
      </defs>
      <rect width={cam.W} height={cam.H} fill="#04050a" />
      <Render cam={cam} m={{ ...m, caixas: [], detalhes: [], solidos: [] }} atores={[]} prefixo="qf" />
      {jan.prof > 10 && manha < 0.5 && <ellipse cx={jan.x} cy={jan.y + 60 * jan.s} rx={150 * jan.s} ry={170 * jan.s} fill="url(#qLua)" />}
      <Render cam={cam} m={{ ...m, fundo: [] }} atores={[...atores, ...(rel.prof > 8 ? [{ prof: rel.prof - 0.6, vol: { min: P(-176, -60, 79.0), max: P(-164, -52, 79.3) }, el: <Texto3D cam={cam} p={P(-170, -55.8, 79.3)} tam={4.6} cor="#ff3a2a" texto={relogio} peso={800} /> }] : [])]} prefixo="qr" />
      {ab.prof > 10 && (props.abajur ?? 0) > 0 && <circle cx={ab.x} cy={ab.y} r={130 * ab.s} fill="url(#qAbajur)" opacity={props.abajur} />}
      {porta.prof > 10 && luz > 0 && <ellipse cx={porta.x} cy={porta.y} rx={70 * porta.s} ry={22 * porta.s} fill="url(#qPorta)" opacity={luz} />}
      {manha > 0 && <rect width={cam.W} height={cam.H} fill="#ffcf8a" opacity={0.08 * manha} style={{ mixBlendMode: 'screen' }} />}
      {frente}
      <rect width={cam.W} height={cam.H} filter="url(#qRebo)" opacity={0.06} style={{ mixBlendMode: 'overlay' }} />
    </svg>
  );
};
