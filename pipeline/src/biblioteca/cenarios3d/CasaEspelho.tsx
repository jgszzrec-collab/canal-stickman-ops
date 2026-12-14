import React from 'react';
import { Cam, V3, poli, proj, caixa, rgb, discoChao, semente } from './motor3d';
import { DesenhaSolido, volDe, LUZES_PADRAO, type Solido, type Luzes, type Vol } from './solidos';
import { ordenar, type ItemCena } from './ordem';

// ---------------------------------------------------------------------------
// Cenários 3D do CURTO-04 "O espelho": banheiro (espelho sobre a pia) e sala (TV desligada).
// Superfícies que refletem (espelho, tela da TV) desenham o MUNDO ESPELHADO pelo plano z do vidro,
// recortado no formato do vidro. Assim o reflexo do personagem e do cômodo sai da própria geometria,
// e o episódio pode fazer o reflexo desobedecer.
// 1 unidade = 1 cm, y para baixo (chão em y = 0). Câmera olha para +z.
// ---------------------------------------------------------------------------

const P = (x: number, y: number, z: number): V3 => ({ x, y, z });
type RGB = [number, number, number];
// vol: área de ocupação no mundo (caixa envolvente). Com ela o ator entra na ordenação espacial
// (ordem.ts) junto com os móveis; sem ela, só pela profundidade.
export type Ator3D = { prof: number; el: React.ReactNode; vol?: Vol };
// sobre: id da caixa onde o objeto está apoiado; ele é desenhado logo depois dela (ordem = desempate)
export type Quad = { pts: V3[]; fill: string; extra?: Record<string, unknown>; sobre?: string; ordem?: number };
export type Caixa = { min: V3; max: V3; cor: RGB; sombra?: boolean; id?: string; sobre?: string; ordem?: number };
export type Mundo = { fundo: Quad[]; caixas: Caixa[]; detalhes: Quad[]; solidos?: Solido[]; luzes?: Luzes };

const norm = (v: V3) => { const n = Math.hypot(v.x, v.y, v.z) || 1; return { x: v.x / n, y: v.y / n, z: v.z / n }; };
const LUZ_TETO = norm({ x: 0.15, y: 1, z: 0.45 });

// espelha o mundo pelo plano z = zp
const espQuad = (q: Quad, zp: number): Quad => ({ ...q, pts: q.pts.map((p) => P(p.x, p.y, 2 * zp - p.z)) });
const espCaixa = (c: Caixa, zp: number): Caixa => ({ ...c, min: P(c.min.x, c.min.y, 2 * zp - c.max.z), max: P(c.max.x, c.max.y, 2 * zp - c.min.z) });
const espelharMundo = (m: Mundo, zp: number, filtro: (q: Quad) => boolean = () => true): Mundo => ({
  fundo: m.fundo.filter(filtro).map((q) => espQuad(q, zp)), caixas: m.caixas.filter((c) => c.max.z <= zp + 0.01 && c.min.z < zp - 3).map((c) => espCaixa(c, zp)), detalhes: m.detalhes.map((q) => espQuad(q, zp)),
  solidos: (m.solidos ?? []).filter((s) => volDe(s.malha).max.z <= zp + 0.01).map((s) => ({ ...s, malha: { v: s.malha.v.map((p) => P(p.x, p.y, 2 * zp - p.z)), f: s.malha.f.map((f) => [...f].reverse()) } })), luzes: m.luzes,
});

const centro = (pts: V3[]) => P(pts.reduce((s, p) => s + p.x, 0) / pts.length, pts.reduce((s, p) => s + p.y, 0) / pts.length, pts.reduce((s, p) => s + p.z, 0) / pts.length);

// desenha o mundo: fundo na ordem dada; decalques do piso logo depois; caixas, sólidos, detalhes e atores
// ordenados pela ocupação espacial (ordem.ts), com a profundidade como desempate
const volPts = (pts: V3[]): Vol => {
  const min = P(Infinity, Infinity, Infinity), max = P(-Infinity, -Infinity, -Infinity);
  for (const p of pts) { min.x = Math.min(min.x, p.x); min.y = Math.min(min.y, p.y); min.z = Math.min(min.z, p.z); max.x = Math.max(max.x, p.x); max.y = Math.max(max.y, p.y); max.z = Math.max(max.z, p.z); }
  return { min, max };
};
export const itensCena = (cam: Cam, m: Mundo, atores: Ator3D[], prefixo: string) => {
  const pg = (pts: V3[], fill: string, extra: Record<string, unknown> = {}, key: string) => { const d = poli(cam, pts); return d ? <polygon key={key} points={d} fill={fill} {...extra} /> : null; };
  const itens: ItemCena[] = [];
  const piso: React.ReactNode[] = [];
  const base: Record<string, number> = {};
  const profCaixa = (c: Caixa) => proj(cam, P((c.min.x + c.max.x) / 2, c.max.y, c.min.z)).prof;
  m.caixas.forEach((c) => { if (c.id) base[c.id] = profCaixa(c); });
  const apoio = (sobre: string | undefined, ordem = 1, normal: number) => (sobre && base[sobre] !== undefined ? base[sobre] - 0.05 * ordem : normal);
  m.caixas.forEach((c, i) => {
    const fs = caixa(cam, c.min, c.max, c.cor, LUZ_TETO);
    const pc = apoio(c.sobre, c.ordem, profCaixa(c));
    itens.push({ prof: pc, vol: { min: c.min, max: c.max }, ordem: c.ordem, el: <g key={`${prefixo}c${i}`}>
      {c.sombra !== false && c.max.y === 0 && pg([P(c.min.x - 5, 0, c.min.z - 6), P(c.max.x + 5, 0, c.min.z - 6), P(c.max.x + 5, 0, c.max.z + 3), P(c.min.x - 5, 0, c.max.z + 3)], '#000', { opacity: 0.4 }, `${prefixo}cs${i}`)}
      {fs.sort((a, b) => b.prof - a.prof).map((f, j) => pg(f.pts, rgb(f.cor), { stroke: '#08090b', strokeWidth: 1.4, strokeLinejoin: 'round' }, `${prefixo}c${i}_${j}`))}
    </g> });
  });
  const idSombra = `${prefixo}SombraContato`;
  (m.solidos ?? []).forEach((s, i) => {
    const vol = volDe(s.malha);
    const c = proj(cam, P((vol.min.x + vol.max.x) / 2, (vol.min.y + vol.max.y) / 2, (vol.min.z + vol.max.z) / 2));
    itens.push({ prof: c.prof, vol, nome: `s${i}`, el: <DesenhaSolido key={`${prefixo}s${i}`} cam={cam} s={s} luzes={m.luzes ?? LUZES_PADRAO} idSombra={idSombra} /> });
  });
  m.detalhes.forEach((q, i) => {
    if (q.pts.every((p) => p.y > -1.2 && p.y <= 0)) { piso.push(pg(q.pts, q.fill, q.extra, `${prefixo}p${i}`)); return; }
    const pc = apoio(q.sobre, q.ordem, proj(cam, centro(q.pts)).prof - 0.5);
    itens.push({ prof: pc, vol: volPts(q.pts), ordem: q.ordem, el: pg(q.pts, q.fill, q.extra, `${prefixo}d${i}`) });
  });
  itens.push(...atores.filter((a) => a.prof > 6));
  return { itens, piso, idSombra, pg };
};
export const Render: React.FC<{ cam: Cam; m: Mundo; atores: Ator3D[]; prefixo: string }> = ({ cam, m, atores, prefixo }) => {
  const { itens, piso, idSombra, pg } = itensCena(cam, m, atores, prefixo);
  const ord = ordenar(cam, itens);
  return (
    <g>
      <defs><radialGradient id={idSombra} cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#000" stopOpacity="0.62" /><stop offset="0.6" stopColor="#000" stopOpacity="0.38" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient></defs>
      {m.fundo.map((q, i) => pg(q.pts, q.fill, q.extra, `${prefixo}f${i}`))}
      {piso}
      {ord.map((o, i) => <g key={`${prefixo}o${i}`}>{o.el}</g>)}
    </g>
  );
};

// disco num plano vertical z = zc (relógio de parede, etc.)
export const discoV = (cx: number, cy: number, zc: number, r: number, n = 24): V3[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return P(cx + Math.cos(a) * r, cy + Math.sin(a) * r, zc); });
const ponteiro = (cx: number, cy: number, zc: number, ang: number, len: number, w: number): V3[] => {
  const dx = Math.sin(ang), dy = -Math.cos(ang), nx = -dy * w, ny = dx * w;
  return [P(cx + nx, cy + ny, zc), P(cx + dx * len + nx, cy + dy * len + ny, zc), P(cx + dx * len - nx, cy + dy * len - ny, zc), P(cx - nx, cy - ny, zc)];
};
// rótulo de texto preso num ponto do mundo
export const Texto3D: React.FC<{ cam: Cam; p: V3; tam: number; cor: string; texto: string; op?: number; peso?: number }> = ({ cam, p, tam, cor, texto, op = 1, peso = 700 }) => {
  const q = proj(cam, p);
  if (q.prof < 6) return null;
  return <text x={q.x} y={q.y} fontSize={tam * q.s} fill={cor} opacity={op} fontFamily="Inter, Arial, sans-serif" fontWeight={peso} textAnchor="middle" dominantBaseline="middle">{texto}</text>;
};

const azulejos = (x0: number, x1: number, y0: number, y1: number, z: number | null, xFixo: number | null, passo: number, cor: string, op: number, zz?: [number, number]): Quad[] => {
  const q: Quad[] = [];
  if (z !== null) {
    for (let x = x0; x <= x1; x += passo) q.push({ pts: [P(x, y0, z), P(x + 0.8, y0, z), P(x + 0.8, y1, z), P(x, y1, z)], fill: cor, extra: { opacity: op } });
    for (let y = y1; y >= y0; y -= passo) q.push({ pts: [P(x0, y, z), P(x1, y, z), P(x1, y - 0.8, z), P(x0, y - 0.8, z)], fill: cor, extra: { opacity: op } });
  } else if (xFixo !== null && zz) {
    for (let zq = zz[0]; zq <= zz[1]; zq += passo) q.push({ pts: [P(xFixo, y0, zq), P(xFixo, y0, zq + 0.8), P(xFixo, y1, zq + 0.8), P(xFixo, y1, zq)], fill: cor, extra: { opacity: op } });
    for (let y = y1; y >= y0; y -= passo) q.push({ pts: [P(xFixo, y, zz[0]), P(xFixo, y, zz[1]), P(xFixo, y - 0.8, zz[1]), P(xFixo, y - 0.8, zz[0])], fill: cor, extra: { opacity: op } });
  }
  return q;
};

// =========================== BANHEIRO ===========================
export const BANHO = { xE: -140, xD: 140, zFundo: 0, zFrente: -300, teto: -250, esp: { x0: -48, x1: 48, y0: -192, y1: -98 } };

const mundoBanheiro = (luz: number, fundoLiso = false): Mundo => {
  const { xE, xD, zFundo, zFrente, teto } = BANHO;
  const k = luz;
  const c = (r: number, g: number, b: number) => rgb([r * k, g * k, b * k]);
  const fundo: Quad[] = [
    { pts: [P(xE, teto, zFundo), P(xD, teto, zFundo), P(xD, 0, zFundo), P(xE, 0, zFundo)], fill: 'url(#bParedeF)' },
    { pts: [P(xE, teto, zFrente), P(xE, teto, zFundo), P(xE, 0, zFundo), P(xE, 0, zFrente)], fill: 'url(#bParedeE)' },
    { pts: [P(xD, teto, zFundo), P(xD, teto, zFrente), P(xD, 0, zFrente), P(xD, 0, zFundo)], fill: 'url(#bParedeD)' },
    { pts: [P(xD, teto, zFrente), P(xE, teto, zFrente), P(xE, 0, zFrente), P(xD, 0, zFrente)], fill: c(44, 52, 50) },
    { pts: [P(xE, teto, zFrente), P(xD, teto, zFrente), P(xD, teto, zFundo), P(xE, teto, zFundo)], fill: c(20, 23, 24) },
    { pts: [P(xE, 0, zFrente), P(xD, 0, zFrente), P(xD, 0, zFundo), P(xE, 0, zFundo)], fill: 'url(#bPiso)' },
    // porta do banheiro (parede da frente, só aparece no espelho e no ponto de vista do espelho): fresta escura
    { pts: [P(110, -212, zFrente + 0.3), P(28, -212, zFrente + 0.3), P(28, 0, zFrente + 0.3), P(110, 0, zFrente + 0.3)], fill: c(58, 46, 40) },
    { pts: [P(104, -206, zFrente + 0.5), P(34, -206, zFrente + 0.5), P(34, 0, zFrente + 0.5), P(104, 0, zFrente + 0.5)], fill: c(70, 56, 47) },
    { pts: [P(104, -206, zFrente + 0.6), P(98, -206, zFrente + 0.6), P(98, 0, zFrente + 0.6), P(104, 0, zFrente + 0.6)], fill: '#020203' },
    { pts: [P(46, -104, zFrente + 0.8), P(40, -104, zFrente + 0.8), P(40, -98, zFrente + 0.8), P(46, -98, zFrente + 0.8)], fill: '#9c8a64' },
  ];
  if (!fundoLiso) {
    fundo.push(...azulejos(xE, xD, -125, 0, zFundo - 0.2, null, 25, '#0d1110', 0.55));
    fundo.push(...azulejos(0, 0, -125, 0, null, xE + 0.2, 25, '#0d1110', 0.5, [zFrente, zFundo]));
    fundo.push(...azulejos(0, 0, -125, 0, null, xD - 0.2, 25, '#0d1110', 0.5, [zFrente, zFundo]));
    fundo.push({ pts: [P(xE, -127, zFundo - 0.3), P(xD, -127, zFundo - 0.3), P(xD, -124, zFundo - 0.3), P(xE, -124, zFundo - 0.3)], fill: '#0a0d0c', extra: { opacity: 0.8 } });
    // oclusão nos cantos do chão
    fundo.push({ pts: [P(xE, 0, zFundo - 40), P(xD, 0, zFundo - 40), P(xD, 0, zFundo), P(xE, 0, zFundo)], fill: 'url(#bOcl)' });
    // poça de luz da luminária sobre o espelho
    fundo.push({ pts: discoChao({} as Cam, 0, -70, 120, 110), fill: 'url(#bPoca)' });
  }
  const caixas: Caixa[] = [
    { min: P(-66, -82, -54), max: P(66, 0, 0), cor: [62 * k, 58 * k, 52 * k] },            // gabinete da pia
    { min: P(-70, -86, -58), max: P(70, -82, 0), cor: [170 * k, 170 * k, 162 * k], sombra: false, id: 'tampo' }, // tampo
    { min: P(-4, -104, -12), max: P(4, -86, -4), cor: [150 * k, 152 * k, 156 * k], sombra: false, sobre: 'tampo', ordem: 5 }, // torneira
    { min: P(-3, -104, -24), max: P(3, -100, -12), cor: [150 * k, 152 * k, 156 * k], sombra: false, sobre: 'tampo', ordem: 6 }, // bica
    { min: P(42, -100, -30), max: P(52, -86, -20), cor: [70 * k, 110 * k, 120 * k], sombra: false, sobre: 'tampo', ordem: 5 },  // copo das escovas
    { min: P(-54, -197, -2.5), max: P(54, -192, 0), cor: [36 * k, 34 * k, 32 * k], sombra: false },  // moldura do espelho
    { min: P(-54, -98, -2.5), max: P(54, -93, 0), cor: [36 * k, 34 * k, 32 * k], sombra: false },
    { min: P(-54, -192, -2.5), max: P(-48, -98, 0), cor: [36 * k, 34 * k, 32 * k], sombra: false },
    { min: P(48, -192, -2.5), max: P(54, -98, 0), cor: [36 * k, 34 * k, 32 * k], sombra: false },
    { min: P(-42, -214, -9), max: P(42, -206, 0), cor: [210, 220, 196], sombra: false },              // luminária
    // vaso sanitário à direita da pia
    { min: P(86, -82, -20), max: P(124, -40, 0), cor: [168 * k, 170 * k, 164 * k] },                  // caixa acoplada
    { min: P(84, -84, -22), max: P(126, -80, 0), cor: [182 * k, 184 * k, 178 * k], sombra: false },
    { min: P(90, -38, -62), max: P(120, 0, -20), cor: [160 * k, 162 * k, 156 * k] },                  // bacia
    { min: P(88, -42, -66), max: P(122, -38, -18), cor: [176 * k, 178 * k, 172 * k], sombra: false },  // tampa
    // prateleira com frascos acima do vaso
    { min: P(80, -168, -14), max: P(132, -165, 0), cor: [60 * k, 48 * k, 40 * k], sombra: false },
    { min: P(84, -186, -10), max: P(92, -168, -3), cor: [60 * k, 120 * k, 110 * k], sombra: false },
    { min: P(96, -180, -10), max: P(103, -168, -4), cor: [190 * k, 170 * k, 120 * k], sombra: false },
    { min: P(108, -190, -9), max: P(114, -168, -4), cor: [150 * k, 60 * k, 70 * k], sombra: false },
    { min: P(118, -176, -10), max: P(128, -168, -2), cor: [200 * k, 200 * k, 205 * k], sombra: false },
    // saboneteira e frasco no tampo
    { min: P(-62, -100, -16), max: P(-52, -86, -6), cor: [220 * k, 210 * k, 190 * k], sombra: false, sobre: 'tampo', ordem: 5 },
    { min: P(-60, -106, -14), max: P(-54, -100, -8), cor: [60 * k, 60 * k, 64 * k], sombra: false, sobre: 'tampo', ordem: 6 },
    // varão da cortina do box (esquerda)
    { min: P(-140, -212, -146), max: P(-78, -209, -143), cor: [150, 150, 150], sombra: false },
  ];
  const detalhes: Quad[] = [
    // cuba (elipse escura no tampo) e ralo
    { pts: discoChao({} as Cam, 0, -30, 40, 20, -86.3), fill: c(118, 120, 116), sobre: 'tampo', ordem: 1 },
    { pts: discoChao({} as Cam, 0, -30, 34, 16, -86.4), fill: c(80, 84, 82), sobre: 'tampo', ordem: 2 },
    { pts: discoChao({} as Cam, 0, -28, 5, 3, -86.5), fill: '#0b0b0c', sobre: 'tampo', ordem: 3 },
    // portas do gabinete
    { pts: [P(-1, -78, -54.3), P(1, -78, -54.3), P(1, -4, -54.3), P(-1, -4, -54.3)], fill: '#0d0c0b' },
    { pts: [P(-12, -50, -54.4), P(-8, -50, -54.4), P(-8, -34, -54.4), P(-12, -34, -54.4)], fill: '#a59a84' },
    { pts: [P(8, -50, -54.4), P(12, -50, -54.4), P(12, -34, -54.4), P(8, -34, -54.4)], fill: '#a59a84' },
    // escovas no copo
    { pts: [P(45, -116, -25), P(46.5, -116, -25), P(46.5, -100, -25), P(45, -100, -25)], fill: '#d84a4a', sobre: 'tampo', ordem: 7 },
    // tapete na frente da pia
    { pts: [P(-50, -0.4, -120), P(40, -0.4, -120), P(40, -0.4, -66), P(-50, -0.4, -66)], fill: c(52, 70, 86) },
    { pts: [P(-46, -0.5, -116), P(36, -0.5, -116), P(36, -0.5, -112), P(-46, -0.5, -112)], fill: c(80, 100, 118) },
    // toalha no aro (parede direita)
    { pts: [P(xD - 1, -150, -150), P(xD - 1, -150, -110), P(xD - 6, -70, -108), P(xD - 6, -70, -152)], fill: c(110, 40, 44) },
  ];
  // cortina do box: pregas alternando claro/escuro, um pouco aberta na frente
  for (let i = 0; i < 14; i++) {
    const z0 = -146 + i * 10, z1 = z0 + 10, x0 = -80 + (i % 2 ? 4 : -4), x1 = -80 + (i % 2 ? -4 : 4);
    const tom = i % 2 ? 0.72 : 0.92;
    detalhes.push({ pts: [P(x0, -208, z0), P(x1, -208, z1), P(x1, -14, z1), P(x0, -14, z0)], fill: rgb([150 * k * tom, 168 * k * tom, 160 * k * tom]) });
  }
  // piso de ladrilho, saída de ar no teto, interruptor ao lado da porta, mofo no canto
  for (let x = xE; x <= xD; x += 30) fundo.push({ pts: [P(x, -0.1, zFrente), P(x + 0.8, -0.1, zFrente), P(x + 0.8, -0.1, zFundo), P(x, -0.1, zFundo)], fill: '#000', extra: { opacity: 0.35 } });
  for (let z = zFrente; z <= zFundo; z += 30) fundo.push({ pts: [P(xE, -0.1, z), P(xD, -0.1, z), P(xD, -0.1, z + 0.8), P(xE, -0.1, z + 0.8)], fill: '#000', extra: { opacity: 0.35 } });
  fundo.push({ pts: [P(-25, teto + 0.3, -170), P(25, teto + 0.3, -170), P(25, teto + 0.3, -140), P(-25, teto + 0.3, -140)], fill: '#0c0e0e' });
  for (let i = 0; i < 5; i++) fundo.push({ pts: [P(-22, teto + 0.4, -167 + i * 6), P(22, teto + 0.4, -167 + i * 6), P(22, teto + 0.4, -165 + i * 6), P(-22, teto + 0.4, -165 + i * 6)], fill: '#2a302f' });
  fundo.push({ pts: [P(16, -128, zFrente + 0.5), P(8, -128, zFrente + 0.5), P(8, -116, zFrente + 0.5), P(16, -116, zFrente + 0.5)], fill: c(150, 150, 140) });
  fundo.push({ pts: [P(xD - 0.4, teto, -40), P(xD - 0.4, teto, 0), P(xD - 0.4, teto + 70, 0), P(xD - 0.4, teto + 30, -20)], fill: '#0b0f0c', extra: { opacity: 0.5 } });
  fundo.push({ pts: [P(-60, -98.4, -0.4), P(60, -98.4, -0.4), P(54, -88, -0.4), P(-54, -88, -0.4)], fill: '#1d2422', extra: { opacity: 0.4 } });
  return { fundo, caixas, detalhes };
};

// celular aceso no tampo da pia, marcando a hora
export const Celular: React.FC<{ cam: Cam; t: number; hora?: string }> = ({ cam, t, hora = '00:05' }) => {
  const y = -86.6, x0 = -50, x1 = -38, z0 = -44, z1 = -22;
  const pts = (a: number, b: number, c: number, d: number) => poli(cam, [P(a, y, c), P(b, y, c), P(b, y, d), P(a, y, d)]);
  const corpo = pts(x0, x1, z0, z1), tela = pts(x0 + 0.8, x1 - 0.8, z0 + 1.2, z1 - 1.2);
  const brilho = 0.85 + 0.15 * Math.sin(t * 3);
  return (
    <g>
      {corpo && <polygon points={corpo} fill="#0b0b0d" />}
      {tela && <polygon points={tela} fill="#3d5f8f" opacity={brilho} />}
      {tela && <polygon points={tela} fill="url(#bTelaCel)" opacity={0.8} />}
      <Texto3D cam={cam} p={P((x0 + x1) / 2, y - 0.1, (z0 + z1) / 2 + 3)} tam={3.6} cor="#f4f7ff" texto={hora} op={brilho} peso={300} />
    </g>
  );
};

export type BanheiroProps = {
  cam: Cam; t: number; luz?: number;
  atores?: Ator3D[];           // mundo real
  reflexo?: Ator3D[];          // dentro do espelho (já em coordenadas espelhadas)
  noVidro?: React.ReactNode;   // marcas presas no vidro (mão, embaçado)
  tremorVidro?: number;
  vidroBranco?: number;        // flash do vidro nas batidas
  semEspelho?: boolean;
  celular?: boolean;
};

export const Banheiro: React.FC<BanheiroProps> = ({ cam, t, luz = 1, atores = [], reflexo = [], noVidro, tremorVidro = 0, vidroBranco = 0, celular = true }) => {
  const falha = (Math.sin(t * 1.3) > 0.992 ? 0.55 : 1) * (0.96 + 0.04 * Math.sin(t * 50));
  const k = luz * falha;
  const m = mundoBanheiro(k);
  const { esp } = BANHO;
  const vidro = [P(esp.x0, esp.y0, -0.3), P(esp.x1, esp.y0, -0.3), P(esp.x1, esp.y1, -0.3), P(esp.x0, esp.y1, -0.3)];
  const dv = poli(cam, vidro);
  const mEsp = espelharMundo(m, 0, (q) => !(q.pts.every((p) => Math.abs(p.z) < 1)));
  const tv = tremorVidro * Math.sin(t * 120) * 3;
  const lum = proj(cam, P(0, -206, -10));
  return (
    <svg width={cam.W} height={cam.H} style={{ position: 'absolute' }}>
      <defs>
        <linearGradient id="bParedeF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={rgb([58 * k, 66 * k, 62 * k])} /><stop offset="0.5" stopColor={rgb([74 * k, 86 * k, 80 * k])} /><stop offset="1" stopColor={rgb([50 * k, 58 * k, 55 * k])} /></linearGradient>
        <linearGradient id="bParedeE" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={rgb([22 * k, 26 * k, 25 * k])} /><stop offset="1" stopColor={rgb([52 * k, 60 * k, 57 * k])} /></linearGradient>
        <linearGradient id="bParedeD" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stopColor={rgb([24 * k, 28 * k, 27 * k])} /><stop offset="1" stopColor={rgb([56 * k, 64 * k, 60 * k])} /></linearGradient>
        <linearGradient id="bPiso" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor={rgb([30 * k, 32 * k, 33 * k])} /><stop offset="1" stopColor={rgb([62 * k, 66 * k, 64 * k])} /></linearGradient>
        <radialGradient id="bPoca" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#e9f5d6" stopOpacity={0.16 * k} /><stop offset="1" stopColor="#e9f5d6" stopOpacity="0" /></radialGradient>
        <linearGradient id="bOcl" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#000" stopOpacity="0.6" /><stop offset="1" stopColor="#000" stopOpacity="0" /></linearGradient>
        <linearGradient id="bVidro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#bfe0d8" stopOpacity="0.10" /><stop offset="0.42" stopColor="#bfe0d8" stopOpacity="0.02" /><stop offset="0.47" stopColor="#e8fff8" stopOpacity="0.09" /><stop offset="0.53" stopColor="#bfe0d8" stopOpacity="0.01" /><stop offset="1" stopColor="#0a1412" stopOpacity="0.25" /></linearGradient>
        <radialGradient id="bTelaCel" cx="0.5" cy="0.4" r="0.7"><stop offset="0" stopColor="#9cc3ff" stopOpacity="0.6" /><stop offset="1" stopColor="#1b2a44" stopOpacity="0" /></radialGradient>
        <radialGradient id="bLum" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#efffe0" stopOpacity="0.5" /><stop offset="1" stopColor="#efffe0" stopOpacity="0" /></radialGradient>
        {dv && <clipPath id="bClipEsp"><polygon points={dv} /></clipPath>}
        <filter id="bRebo" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="9" /><feColorMatrix values="0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0.9 -0.35" /></filter>
      </defs>
      <rect width={cam.W} height={cam.H} fill="#050606" />
      <Render cam={cam} m={{ ...m, caixas: [], detalhes: [] }} atores={[]} prefixo="bf" />
      {dv && (
        <g clipPath="url(#bClipEsp)">
          <g transform={`translate(${tv} 0)`}>
            <rect width={cam.W} height={cam.H} fill="#060807" />
            <Render cam={cam} m={mEsp} atores={reflexo} prefixo="be" />
            <polygon points={dv} fill="#0c1513" opacity={0.18} />
          </g>
          <polygon points={dv} fill="url(#bVidro)" />
          {noVidro}
          {vidroBranco > 0 && <polygon points={dv} fill="#dff5ee" opacity={0.18 * vidroBranco} />}
        </g>
      )}
      <Render cam={cam} m={{ ...m, fundo: [] }} atores={celular ? [...atores, { prof: proj(cam, P(-44, -86, -58)).prof - 0.5, el: <Celular cam={cam} t={t} /> }] : atores} prefixo="br" />
      {lum.prof > 10 && <ellipse cx={lum.x} cy={lum.y} rx={70 * lum.s} ry={30 * lum.s} fill="url(#bLum)" opacity={k} />}
      <rect width={cam.W} height={cam.H} filter="url(#bRebo)" opacity={0.06} style={{ mixBlendMode: 'overlay' }} />
    </svg>
  );
};

// =========================== SALA ===========================
export const SALA = { xE: -330, xD: 330, zFundo: 300, zFrente: -420, teto: -260, telaZ: 291.5, tela: { x0: -95, x1: 95, y0: -168, y1: -72 } };

const mundoSala = (k: number, cortina: number, lencol: number, retrato: number): Mundo => {
  const { xE, xD, zFundo, zFrente, teto } = SALA;
  const c = (r: number, g: number, b: number) => rgb([r * k, g * k, b * k]);
  const zF = zFundo - 0.3;
  const fundo: Quad[] = [
    { pts: [P(xE, teto, zFundo), P(xD, teto, zFundo), P(xD, 0, zFundo), P(xE, 0, zFundo)], fill: 'url(#sParedeF)' },
    { pts: [P(xE, teto, zFrente), P(xE, teto, zFundo), P(xE, 0, zFundo), P(xE, 0, zFrente)], fill: 'url(#sParedeE)' },
    { pts: [P(xD, teto, zFundo), P(xD, teto, zFrente), P(xD, 0, zFrente), P(xD, 0, zFundo)], fill: 'url(#sParedeD)' },
    { pts: [P(xD, teto, zFrente), P(xE, teto, zFrente), P(xE, 0, zFrente), P(xD, 0, zFrente)], fill: c(30, 30, 38) },
    { pts: [P(xE, teto, zFrente), P(xD, teto, zFrente), P(xD, teto, zFundo), P(xE, teto, zFundo)], fill: c(12, 12, 16) },
    { pts: [P(xE, 0, zFrente), P(xD, 0, zFrente), P(xD, 0, zFundo), P(xE, 0, zFundo)], fill: 'url(#sPiso)' },
  ];
  // tábuas do piso
  for (let x = xE; x < xD; x += 22) fundo.push({ pts: [P(x, -0.1, zFrente), P(x + 0.9, -0.1, zFrente), P(x + 0.9, -0.1, zFundo), P(x, -0.1, zFundo)], fill: '#000', extra: { opacity: 0.35 } });
  // tapete
  fundo.push({ pts: [P(-150, -0.3, 60), P(150, -0.3, 60), P(150, -0.3, 230), P(-150, -0.3, 230)], fill: c(48, 26, 30) });
  // janela (direita) com luar
  const J = { x0: 165, x1: 295, y0: -212, y1: -92 };
  fundo.push({ pts: [P(J.x0 - 6, J.y0 - 6, zF), P(J.x1 + 6, J.y0 - 6, zF), P(J.x1 + 6, J.y1 + 6, zF), P(J.x0 - 6, J.y1 + 6, zF)], fill: '#0b0b0e' });
  fundo.push({ pts: [P(J.x0, J.y0, zF - 0.1), P(J.x1, J.y0, zF - 0.1), P(J.x1, J.y1, zF - 0.1), P(J.x0, J.y1, zF - 0.1)], fill: '#5a6f9c' });
  fundo.push({ pts: [P(229, J.y0, zF - 0.2), P(232, J.y0, zF - 0.2), P(232, J.y1, zF - 0.2), P(229, J.y1, zF - 0.2)], fill: '#0b0b0e' });
  // cortinas: abertas nas laterais, fecham no meio
  const larg = 32 + (66 - 32) * cortina;
  for (const lado of [0, 1]) {
    const xa = lado === 0 ? J.x0 - 14 : J.x1 + 14 - larg, xb = xa + larg;
    fundo.push({ pts: [P(xa, J.y0 - 16, zF - 3), P(xb, J.y0 - 16, zF - 3), P(xb + (lado ? 0 : 4), J.y1 + 30, zF - 3), P(xa - (lado ? 4 : 0), J.y1 + 30, zF - 3)], fill: c(70, 34, 40) });
    for (let i = 1; i < 5; i++) { const xx = xa + (larg * i) / 5; fundo.push({ pts: [P(xx, J.y0 - 16, zF - 3.2), P(xx + 2.5, J.y0 - 16, zF - 3.2), P(xx + 2.5, J.y1 + 30, zF - 3.2), P(xx, J.y1 + 30, zF - 3.2)], fill: '#000', extra: { opacity: 0.35 } }); }
  }
  fundo.push({ pts: [P(J.x0 - 20, J.y0 - 20, zF - 3.5), P(J.x1 + 20, J.y0 - 20, zF - 3.5), P(J.x1 + 20, J.y0 - 16, zF - 3.5), P(J.x0 - 20, J.y0 - 16, zF - 3.5)], fill: '#15151a' });
  // espelho da sala (esquerda) e o lençol caindo sobre ele
  const E = { x0: -290, x1: -185, y0: -200, y1: -85 };
  fundo.push({ pts: [P(E.x0 - 5, E.y0 - 5, zF), P(E.x1 + 5, E.y0 - 5, zF), P(E.x1 + 5, E.y1 + 5, zF), P(E.x0 - 5, E.y1 + 5, zF)], fill: '#1a1512' });
  fundo.push({ pts: [P(E.x0, E.y0, zF - 0.1), P(E.x1, E.y0, zF - 0.1), P(E.x1, E.y1, zF - 0.1), P(E.x0, E.y1, zF - 0.1)], fill: 'url(#sEspelho)' });
  if (lencol > 0) {
    const yb = E.y0 - 8 + (E.y1 + 35 - (E.y0 - 8)) * lencol;
    const pts: V3[] = [P(E.x0 - 14, E.y0 - 9, zF - 1.5), P(E.x1 + 14, E.y0 - 9, zF - 1.5)];
    for (let i = 0; i <= 8; i++) { const u = 1 - i / 8; pts.push(P(E.x0 - 14 + (E.x1 - E.x0 + 28) * u + (u > 0 && u < 1 ? 0 : 0), yb + 6 * Math.sin(i * 1.9) * lencol, zF - 1.5)); }
    fundo.push({ pts, fill: c(196, 194, 186) });
    for (let i = 1; i < 6; i++) { const xx = E.x0 - 14 + ((E.x1 - E.x0 + 28) * i) / 6; fundo.push({ pts: [P(xx, E.y0 - 6, zF - 1.7), P(xx + 2, E.y0 - 6, zF - 1.7), P(xx + 5 * Math.sin(i), yb - 4, zF - 1.7), P(xx + 3 + 5 * Math.sin(i), yb - 4, zF - 1.7)], fill: '#000', extra: { opacity: 0.18 } }); }
  }
  // luminária de chão (canto esquerdo): única luz quente
  const caixas: Caixa[] = [
    { min: P(-135, -48, 255), max: P(135, 0, 300), cor: [44 * k, 36 * k, 34 * k] },                 // rack
    { min: P(-100, -173, 292), max: P(100, -67, 299), cor: [16, 16, 18], sombra: false },          // TV
    { min: P(-10, -67, 285), max: P(10, -48, 296), cor: [20, 20, 22], sombra: false },           // pé da TV
    { min: P(-125, -44, -48), max: P(125, 0, 38), cor: [50 * k, 44 * k, 56 * k] },                // assento do sofá
    { min: P(-125, -100, -66), max: P(125, 0, -44), cor: [46 * k, 40 * k, 52 * k] },              // encosto
    { min: P(-140, -64, -66), max: P(-125, 0, 38), cor: [42 * k, 36 * k, 48 * k] },               // braço esq
    { min: P(125, -64, -66), max: P(140, 0, 38), cor: [42 * k, 36 * k, 48 * k] },                 // braço dir
    { min: P(-302, -4, 190), max: P(-282, 0, 210), cor: [30, 30, 32] },                           // base luminária
    { min: P(-293.5, -150, 198.5), max: P(-290.5, -4, 201.5), cor: [30, 30, 32], sombra: false },  // haste
  ];
  // porta-retrato no rack: em pé (foto dele) ou virado para baixo
  const det: Quad[] = [];
  if (retrato < 1) {
    const a = retrato * Math.PI / 2, h = 24;
    const topo = P(115, -48 - h * Math.cos(a), 270 + h * Math.sin(a));
    det.push({ pts: [P(103, -48, 270), P(127, -48, 270), P(127, topo.y, topo.z), P(103, topo.y, topo.z)], fill: '#2a211b' });
    det.push({ pts: [P(105.5, -50.5, 269.8), P(124.5, -50.5, 269.8), P(124.5, topo.y + 2.5 * Math.cos(a), topo.z - 0.2 - 2.5 * Math.sin(a)), P(105.5, topo.y + 2.5 * Math.cos(a), topo.z - 0.2 - 2.5 * Math.sin(a))], fill: '#b8b2a2' });
  } else {
    caixas.push({ min: P(103, -51, 262), max: P(127, -48, 288), cor: [42, 33, 27], sombra: false });
  }
  // mesa de centro com caneca e controle
  caixas.push({ min: P(-60, -40, 110), max: P(60, -36, 175), cor: [58 * k, 44 * k, 36 * k] });
  for (const [x, z] of [[-55, 115], [55, 115], [-55, 170], [55, 170]]) caixas.push({ min: P(x - 2, -36, z - 2), max: P(x + 2, 0, z + 2), cor: [40 * k, 30 * k, 26 * k] });
  caixas.push({ min: P(-30, -50, 130), max: P(-20, -40, 140), cor: [150 * k, 60 * k, 52 * k], sombra: false });
  caixas.push({ min: P(10, -42, 140), max: P(34, -40, 147), cor: [20, 20, 22], sombra: false });
  // almofadas no sofá
  caixas.push({ min: P(-112, -78, -44), max: P(-72, -44, -34), cor: [90 * k, 70 * k, 60 * k], sombra: false });
  caixas.push({ min: P(78, -76, -44), max: P(114, -44, -34), cor: [60 * k, 70 * k, 84 * k], sombra: false });
  // estante na parede esquerda com livros
  caixas.push({ min: P(-330, -200, -60), max: P(-298, 0, 60), cor: [52 * k, 40 * k, 32 * k] });
  for (let prat = 0; prat < 4; prat++) for (let i = 0; i < 7; i++) {
    const zz = -52 + i * 15 + (prat % 2) * 5, hh = 26 + 8 * semente(prat * 11 + i);
    const cores: RGB[] = [[120, 40, 40], [40, 70, 100], [150, 130, 80], [60, 90, 60], [90, 70, 110]];
    const cc = cores[(prat * 3 + i) % 5];
    caixas.push({ min: P(-297.5, -(prat * 48 + 8) - hh, zz), max: P(-292, -(prat * 48 + 8), zz + 11), cor: [cc[0] * k, cc[1] * k, cc[2] * k], sombra: false });
  }
  // planta no canto direito
  caixas.push({ min: P(292, -40, 250), max: P(318, 0, 276), cor: [96 * k, 60 * k, 44 * k] });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2, r = 22 + 10 * semente(i);
    det.push({ pts: [P(305, -40, 263), P(305 + Math.cos(a) * r, -95 - 30 * semente(i + 5), 263 + Math.sin(a) * r * 0.5), P(305 + Math.cos(a + 0.3) * r * 0.8, -70 - 20 * semente(i + 9), 263 + Math.sin(a + 0.3) * r * 0.4)], fill: rgb([34 * k, 70 * k, 40 * k]) });
  }
  // relógio de parede acima da TV marcando meia-noite e pouco
  fundo.push({ pts: discoV(0, -222, zF - 0.4, 15), fill: '#1b1a1c' });
  fundo.push({ pts: discoV(0, -222, zF - 0.5, 13), fill: c(186, 180, 166) });
  fundo.push({ pts: ponteiro(0, -222, zF - 0.6, 0.02, 9, 0.9), fill: '#111' });
  fundo.push({ pts: ponteiro(0, -222, zF - 0.6, (5 / 60) * Math.PI * 2, 12, 0.6), fill: '#111' });
  // quadros nas paredes
  fundo.push({ pts: [P(-150, -205, zF - 0.4), P(-110, -205, zF - 0.4), P(-110, -150, zF - 0.4), P(-150, -150, zF - 0.4)], fill: '#16110e' });
  fundo.push({ pts: [P(-146, -201, zF - 0.5), P(-114, -201, zF - 0.5), P(-114, -154, zF - 0.5), P(-146, -154, zF - 0.5)], fill: c(70, 84, 96) });
  fundo.push({ pts: [P(-146, -175, zF - 0.6), P(-114, -168, zF - 0.6), P(-114, -154, zF - 0.6), P(-146, -154, zF - 0.6)], fill: c(44, 60, 50) });
  fundo.push({ pts: [P(xE + 0.4, -215, 120), P(xE + 0.4, -215, 200), P(xE + 0.4, -160, 200), P(xE + 0.4, -160, 120)], fill: '#16110e' });
  fundo.push({ pts: [P(xE + 0.5, -211, 124), P(xE + 0.5, -211, 196), P(xE + 0.5, -164, 196), P(xE + 0.5, -164, 124)], fill: c(120, 96, 70) });
  // porta do corredor e interruptor na parede da frente; luminária do teto apagada; rodapés
  fundo.push({ pts: [P(220, -215, zFrente + 0.4), P(130, -215, zFrente + 0.4), P(130, 0, zFrente + 0.4), P(220, 0, zFrente + 0.4)], fill: c(56, 44, 38) });
  fundo.push({ pts: [P(142, -108, zFrente + 0.6), P(134, -108, zFrente + 0.6), P(134, -102, zFrente + 0.6), P(142, -102, zFrente + 0.6)], fill: '#a58e64' });
  fundo.push({ pts: [P(112, -130, zFrente + 0.5), P(104, -130, zFrente + 0.5), P(104, -118, zFrente + 0.5), P(112, -118, zFrente + 0.5)], fill: c(150, 146, 136) });
  fundo.push({ pts: discoChao({} as Cam, 0, -40, 26, 26, teto + 0.5), fill: '#1a1a1e' });
  fundo.push({ pts: [P(xE, -10, zFundo - 0.2), P(xD, -10, zFundo - 0.2), P(xD, 0, zFundo - 0.2), P(xE, 0, zFundo - 0.2)], fill: '#120f0e' });
  // papel de parede listrado nas 3 paredes, faixa de lambri e sanca
  const zFr = zFrente + 0.25;
  for (let x = xE + 12; x < xD; x += 24) {
    fundo.push({ pts: [P(x, teto + 12, zF - 0.05), P(x + 6, teto + 12, zF - 0.05), P(x + 6, -95, zF - 0.05), P(x, -95, zF - 0.05)], fill: '#000', extra: { opacity: 0.1 } });
    fundo.push({ pts: [P(x + 6, teto + 12, zFr), P(x, teto + 12, zFr), P(x, -95, zFr), P(x + 6, -95, zFr)], fill: '#000', extra: { opacity: 0.1 } });
  }
  for (let z = zFrente + 12; z < zFundo; z += 24) {
    fundo.push({ pts: [P(xE + 0.05, teto + 12, z), P(xE + 0.05, teto + 12, z + 6), P(xE + 0.05, -95, z + 6), P(xE + 0.05, -95, z)], fill: '#000', extra: { opacity: 0.1 } });
    fundo.push({ pts: [P(xD - 0.05, teto + 12, z + 6), P(xD - 0.05, teto + 12, z), P(xD - 0.05, -95, z), P(xD - 0.05, -95, z + 6)], fill: '#000', extra: { opacity: 0.1 } });
  }
  fundo.push({ pts: [P(xE, -97, zF - 0.1), P(xD, -97, zF - 0.1), P(xD, -92, zF - 0.1), P(xE, -92, zF - 0.1)], fill: c(64, 50, 42) });
  fundo.push({ pts: [P(xD, -97, zFr), P(xE, -97, zFr), P(xE, -92, zFr), P(xD, -92, zFr)], fill: c(64, 50, 42) });
  fundo.push({ pts: [P(xE + 0.1, -97, zFrente), P(xE + 0.1, -97, zFundo), P(xE + 0.1, -92, zFundo), P(xE + 0.1, -92, zFrente)], fill: c(56, 44, 37) });
  fundo.push({ pts: [P(xD - 0.1, -97, zFundo), P(xD - 0.1, -97, zFrente), P(xD - 0.1, -92, zFrente), P(xD - 0.1, -92, zFundo)], fill: c(56, 44, 37) });
  fundo.push({ pts: [P(xE, teto, zF - 0.1), P(xD, teto, zF - 0.1), P(xD, teto + 10, zF - 0.1), P(xE, teto + 10, zF - 0.1)], fill: c(60, 58, 64) });
  fundo.push({ pts: [P(xD, teto, zFr), P(xE, teto, zFr), P(xE, teto + 10, zFr), P(xD, teto + 10, zFr)], fill: c(60, 58, 64) });
  fundo.push({ pts: [P(xD, -10, zFr), P(xE, -10, zFr), P(xE, 0, zFr), P(xD, 0, zFr)], fill: '#120f0e' });
  // parede da frente: cabideiro com casaco, sapatos, pôster, tomada
  caixas.push({ min: P(-20, -185, zFrente), max: P(60, -180, zFrente + 8), cor: [70 * k, 54 * k, 44 * k], sombra: false });
  det.push({ pts: [P(-8, -182, zFrente + 9), P(22, -182, zFrente + 9), P(28, -95, zFrente + 14), P(-12, -95, zFrente + 14)], fill: c(48, 54, 70) });
  det.push({ pts: [P(4, -182, zFrente + 9.5), P(10, -182, zFrente + 9.5), P(10, -120, zFrente + 13), P(4, -120, zFrente + 13)], fill: '#000', extra: { opacity: 0.3 } });
  det.push({ pts: [P(32, -182, zFrente + 9), P(50, -182, zFrente + 9), P(54, -140, zFrente + 11), P(30, -140, zFrente + 11)], fill: c(110, 96, 60) });
  caixas.push({ min: P(-4, -9, zFrente + 4), max: P(22, 0, zFrente + 34), cor: [30, 26, 24] });
  caixas.push({ min: P(28, -9, zFrente + 6), max: P(54, 0, zFrente + 36), cor: [30, 26, 24] });
  fundo.push({ pts: [P(-90, -200, zFr + 0.1), P(-170, -200, zFr + 0.1), P(-170, -95, zFr + 0.1), P(-90, -95, zFr + 0.1)], fill: '#15110f' });
  fundo.push({ pts: [P(-94, -196, zFr + 0.2), P(-166, -196, zFr + 0.2), P(-166, -99, zFr + 0.2), P(-94, -99, zFr + 0.2)], fill: c(150, 120, 80) });
  fundo.push({ pts: discoV(-130, -150, zFr + 0.3, 20), fill: c(120, 40, 36) });
  fundo.push({ pts: [P(-246, -40, zFr + 0.1), P(-254, -40, zFr + 0.1), P(-254, -30, zFr + 0.1), P(-246, -30, zFr + 0.1)], fill: c(150, 146, 136) });
  // mesinha lateral ao lado do sofá com abajur apagado e livro; manta jogada no sofá; livros na mesa de centro
  caixas.push({ min: P(-185, -55, -40), max: P(-145, 0, 0), cor: [58 * k, 44 * k, 36 * k] });
  caixas.push({ min: P(-172, -62, -26), max: P(-158, -55, -12), cor: [40, 40, 44], sombra: false });
  caixas.push({ min: P(-167, -95, -21), max: P(-163, -62, -17), cor: [40, 40, 44], sombra: false });
  caixas.push({ min: P(-180, -118, -32), max: P(-150, -95, -6), cor: [150 * k, 140 * k, 120 * k], sombra: false });
  caixas.push({ min: P(-182, -58, -36), max: P(-170, -55, -28), cor: [110 * k, 40 * k, 40 * k], sombra: false });
  caixas.push({ min: P(-120, -47, -30), max: P(-50, -44, 30), cor: [80 * k, 60 * k, 54 * k], sombra: false });
  caixas.push({ min: P(20, -38.5, 120), max: P(48, -36, 140), cor: [50 * k, 70 * k, 90 * k], sombra: false });
  caixas.push({ min: P(22, -41, 121), max: P(46, -38.5, 138), cor: [150 * k, 130 * k, 90 * k], sombra: false });
  // padrão do tapete
  for (let i = 0; i < 6; i++) fundo.push({ pts: [P(-140, -0.4, 70 + i * 27), P(140, -0.4, 70 + i * 27), P(140, -0.4, 74 + i * 27), P(-140, -0.4, 74 + i * 27)], fill: c(80, 44, 46) });
  fundo.push({ pts: [P(-150, -0.35, 60), P(-142, -0.35, 60), P(-142, -0.35, 230), P(-150, -0.35, 230)], fill: c(90, 70, 50) });
  fundo.push({ pts: [P(142, -0.35, 60), P(150, -0.35, 60), P(150, -0.35, 230), P(142, -0.35, 230)], fill: c(90, 70, 50) });
  return { fundo, caixas, detalhes: det };
};

export type SalaProps = {
  cam: Cam; t: number;
  cortina?: number; lencol?: number; retrato?: number; // 0..1
  atores?: Ator3D[]; reflexoTV?: Ator3D[];
  fotoRetrato?: React.ReactNode;    // conteúdo desenhado na foto (em pé)
  brilhoTela?: number;
};

export const Sala: React.FC<SalaProps> = ({ cam, t, cortina = 0, lencol = 0, retrato = 0, atores = [], reflexoTV = [], fotoRetrato, brilhoTela = 1 }) => {
  const luar = 1 - 0.75 * cortina;
  const k = 0.75 + 0.25 * luar;
  const m = mundoSala(k, cortina, lencol, retrato);
  const { tela, telaZ } = SALA;
  const vidro = [P(tela.x0, tela.y0, telaZ), P(tela.x1, tela.y0, telaZ), P(tela.x1, tela.y1, telaZ), P(tela.x0, tela.y1, telaZ)];
  const dv = poli(cam, vidro);
  const mEsp = espelharMundo(m, telaZ, (q) => !(q.pts.every((p) => p.z > SALA.zFundo - 5)));
  const lamp = proj(cam, P(-292, -158, 200));
  const lampE = proj(cam, P(-292, -158, 2 * telaZ - 200));
  const led = proj(cam, P(92, -69, 291));
  return (
    <svg width={cam.W} height={cam.H} style={{ position: 'absolute' }}>
      <defs>
        <linearGradient id="sParedeF" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={rgb([46 * k, 38 * k, 34 * k])} /><stop offset="0.6" stopColor={rgb([30 * k, 30 * k, 38 * k])} /><stop offset="1" stopColor={rgb([30 * k + 14 * luar, 34 * k + 16 * luar, 46 * k + 24 * luar])} /></linearGradient>
        <linearGradient id="sParedeE" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={rgb([18 * k, 15 * k, 14 * k])} /><stop offset="1" stopColor={rgb([40 * k, 33 * k, 30 * k])} /></linearGradient>
        <linearGradient id="sParedeD" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stopColor={rgb([14 * k, 15 * k, 20 * k])} /><stop offset="1" stopColor={rgb([30 * k, 32 * k, 42 * k])} /></linearGradient>
        <linearGradient id="sPiso" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor={rgb([26 * k, 20 * k, 19 * k])} /><stop offset="1" stopColor={rgb([50 * k, 40 * k, 36 * k])} /></linearGradient>
        <linearGradient id="sEspelho" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3b4650" /><stop offset="0.5" stopColor="#1b2128" /><stop offset="1" stopColor="#0d1014" /></linearGradient>
        <radialGradient id="sLamp" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#ffcf8a" stopOpacity="0.55" /><stop offset="0.3" stopColor="#ff9d4a" stopOpacity="0.18" /><stop offset="1" stopColor="#ff9d4a" stopOpacity="0" /></radialGradient>
        <linearGradient id="sTelaBrilho" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#9fb2c8" stopOpacity="0.10" /><stop offset="0.35" stopColor="#9fb2c8" stopOpacity="0.02" /><stop offset="0.4" stopColor="#c8d8ea" stopOpacity="0.07" /><stop offset="0.48" stopColor="#9fb2c8" stopOpacity="0.0" /><stop offset="1" stopColor="#000" stopOpacity="0.3" /></linearGradient>
        <filter id="sReflexoTV"><feColorMatrix values="0.6 0 0 0 0.01  0 0.62 0 0 0.012  0 0 0.7 0 0.018  0 0 0 1 0" /></filter>
        {dv && <clipPath id="sClipTela"><polygon points={dv} /></clipPath>}
        <filter id="sRebo" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="3" /><feColorMatrix values="0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0.9 -0.35" /></filter>
      </defs>
      <rect width={cam.W} height={cam.H} fill="#040405" />
      <Render cam={cam} m={{ ...m, caixas: [], detalhes: [] }} atores={[]} prefixo="sf" />
      {lamp.prof > 10 && <circle cx={lamp.x} cy={lamp.y} r={160 * lamp.s} fill="url(#sLamp)" />}
      <Render cam={cam} m={{ ...m, fundo: [] }} atores={dv ? [...atores, { prof: proj(cam, P(0, -120, telaZ)).prof - 1, el: (
        <g clipPath="url(#sClipTela)">
          <rect width={cam.W} height={cam.H} fill="#030304" />
          <g filter="url(#sReflexoTV)" opacity={brilhoTela}>
            <Render cam={cam} m={mEsp} atores={reflexoTV} prefixo="st" />
            {lampE.prof > 10 && <circle cx={lampE.x} cy={lampE.y} r={140 * lampE.s} fill="url(#sLamp)" />}
          </g>
          <polygon points={dv} fill="url(#sTelaBrilho)" />
        </g>
      ) }] : atores} prefixo="sr" />
      {led.prof > 10 && <g><circle cx={led.x} cy={led.y} r={0.9 * led.s} fill="#ff2a3a" /><circle cx={led.x} cy={led.y} r={4 * led.s} fill="#ff2a3a" opacity={0.15} /></g>}
      {retrato < 0.5 && fotoRetrato}
      {lamp.prof > 10 && (() => { const a = proj(cam, P(-310, -172, 200)), b = proj(cam, P(-274, -172, 200)), c2 = proj(cam, P(-282, -146, 200)), d = proj(cam, P(-302, -146, 200)); return <polygon points={`${a.x},${a.y} ${b.x},${b.y} ${c2.x},${c2.y} ${d.x},${d.y}`} fill="#d9a35e" opacity={0.9} />; })()}
      <rect width={cam.W} height={cam.H} filter="url(#sRebo)" opacity={0.06} style={{ mixBlendMode: 'overlay' }} />
    </svg>
  );
};

export const _semente = semente;
