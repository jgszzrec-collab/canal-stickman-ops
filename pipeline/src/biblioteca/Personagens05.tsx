import React from 'react';

// ---------------------------------------------------------------------------
// Personagens do CURTO-05 que NÃO são o protagonista (só ele é stickman com cabeça de trollface).
// - Intruso: homem de moletom escuro com capuz, proporção de adulto, rosto na sombra (olhos e boca visíveis).
// - Mãos pálidas: a "mãe" da porta (pele acinzentada, dedos compridos demais) e a mãe de verdade (pele quente, coração de caneta).
// - Mão do protagonista em primeira pessoa: preta e redonda como o corpo dele, com o coração de caneta.
// Coordenadas locais do Intruso: pés em y = 0, altura em pé ~345 unidades (mesma escala do StickChains).
// ---------------------------------------------------------------------------
type Pt = { x: number; y: number };
const rad = (g: number) => (g * Math.PI) / 180;

// cinemática inversa de 2 ossos: cotovelo/joelho entre a e alvo
const ik = (a: Pt, alvo: Pt, l1: number, l2: number, lado: 1 | -1): { meio: Pt; fim: Pt } => {
  const dx = alvo.x - a.x, dy = alvo.y - a.y;
  let d = Math.hypot(dx, dy);
  const max = l1 + l2 - 0.5;
  const fim = d > max ? { x: a.x + (dx / d) * max, y: a.y + (dy / d) * max } : alvo;
  d = Math.min(d, max);
  const base = Math.atan2(dy, dx);
  const ang = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * Math.max(d, 1e-3)))));
  return { meio: { x: a.x + Math.cos(base + lado * ang) * l1, y: a.y + Math.sin(base + lado * ang) * l1 }, fim };
};
const Osso: React.FC<{ a: Pt; b: Pt; w: number; cor: string }> = ({ a, b, w, cor }) => (
  <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={cor} strokeWidth={w} strokeLinecap="round" />
);

export const ABERTURA_BOCA: Record<string, [number, number]> = { X: [0, 0], A: [0, 0], B: [0.35, 1], C: [0.6, 1], D: [0.95, 1], E: [0.55, 0.7], F: [0.3, 0.55], G: [0.25, 1], H: [0.45, 0.9] };

export type PoseIntruso = {
  ag?: number;              // 0 em pé .. 1 agachado
  tronco?: number;          // graus (inclinação)
  cab?: number;             // graus (cabeça)
  mE?: Pt; mD?: Pt;         // mãos, relativas ao pescoço (y para baixo)
  faca?: 'E' | 'D';
  facaAng?: number;         // direção da lâmina em graus (0 = para cima, 90 = direita)
  boca?: string;            // forma de boca (Rhubarb) quando ele fala
  olhos?: number;           // 0 fechado .. 1 aberto
  dedo?: boolean;           // indicador esticado na mão D (dedo nos lábios)
  pes?: number;             // afastamento dos pés
};

const ROUPA = '#2a2f3a', ROUPA_SOMBRA = '#1a1d25', ROUPA_LUZ = '#56627e', ROUPA_BORDA = '#0b0c10', CALCA = '#1f2129', CALCA_LUZ = '#3a3f4e', LUVA = '#2e2e34', LUVA_LUZ = '#5a5a64', SOMBRA_ROSTO = '#0b0b0e', TENIS = '#121216', SOLA = '#8a8a90';
const TRACO = 2.6; // contorno externo (unidades locais; ~1,1 px a 1 m)

// ---------- membro em tubo: ombro -> cotovelo -> punho como UMA forma contínua ----------
// Contorno por curvas: largura em cada junta, leve volume no meio do segmento (bíceps/antebraço, coxa/panturrilha)
// e junta arredondada, em vez de dois retângulos encavalados.
const tuboPath = (a: Pt, m: Pt, b: Pt, wa: number, wm: number, wb: number, bojo = 0.12) => {
  const seg = (p: Pt, q: Pt) => { const dx = q.x - p.x, dy = q.y - p.y, L = Math.hypot(dx, dy) || 1; return { ux: dx / L, uy: dy / L, nx: -dy / L, ny: dx / L, L }; };
  const s1 = seg(a, m), s2 = seg(m, b);
  // normal média no cotovelo/joelho (junta sem quebra)
  let jx = s1.nx + s2.nx, jy = s1.ny + s2.ny; const jl = Math.hypot(jx, jy) || 1; jx /= jl; jy /= jl;
  const lado = (k: 1 | -1) => {
    const A = { x: a.x + k * s1.nx * wa / 2, y: a.y + k * s1.ny * wa / 2 };
    const M = { x: m.x + k * jx * wm / 2, y: m.y + k * jy * wm / 2 };
    const B = { x: b.x + k * s2.nx * wb / 2, y: b.y + k * s2.ny * wb / 2 };
    const c1 = { x: (A.x + M.x) / 2 + k * s1.nx * s1.L * bojo * 0.5, y: (A.y + M.y) / 2 + k * s1.ny * s1.L * bojo * 0.5 };
    const c2 = { x: (M.x + B.x) / 2 + k * s2.nx * s2.L * bojo * 0.4, y: (M.y + B.y) / 2 + k * s2.ny * s2.L * bojo * 0.4 };
    return { A, M, B, c1, c2 };
  };
  const e = lado(1), d = lado(-1);
  return `M ${e.A.x} ${e.A.y} Q ${e.c1.x} ${e.c1.y} ${e.M.x} ${e.M.y} Q ${e.c2.x} ${e.c2.y} ${e.B.x} ${e.B.y} A ${wb / 2} ${wb / 2} 0 0 ${1} ${d.B.x} ${d.B.y} Q ${d.c2.x} ${d.c2.y} ${d.M.x} ${d.M.y} Q ${d.c1.x} ${d.c1.y} ${d.A.x} ${d.A.y} A ${wa / 2} ${wa / 2} 0 0 ${1} ${e.A.x} ${e.A.y} Z`;
};
export const Tubo: React.FC<{ a: Pt; m: Pt; b: Pt; wa: number; wm: number; wb: number; cor: string; luz?: string; traco?: number; bojo?: number; dobra?: boolean }> = ({ a, m, b, wa, wm, wb, cor, luz, traco = TRACO, bojo, dobra = true }) => {
  const d = tuboPath(a, m, b, wa, wm, wb, bojo);
  // dobra de tecido na junta + luz de recorte de um lado
  const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L, ny = dx / L;
  return (
    <g>
      <path d={d} fill={cor} stroke={ROUPA_BORDA} strokeWidth={traco} strokeLinejoin="round" />
      {/* luz de recorte: um filete por segmento, colado na borda do lado da luz (não atravessa a junta) */}
      {luz && ([[a, m, wa, wm], [m, b, wm, wb]] as Array<[Pt, Pt, number, number]>).map(([p, q, w1, w2], i) => {
        const ddx = q.x - p.x, ddy = q.y - p.y, LL = Math.hypot(ddx, ddy) || 1, sx = -ddy / LL, sy = ddx / LL;
        const k = sx < 0 ? -1 : 1; // sempre do lado esquerdo da tela (janela/lua)
        return <line key={i} x1={p.x - k * sx * w1 * 0.36 + ddx * 0.18} y1={p.y - k * sy * w1 * 0.36 + ddy * 0.18} x2={q.x - k * sx * w2 * 0.36 - ddx * 0.18} y2={q.y - k * sy * w2 * 0.36 - ddy * 0.18} stroke={luz} strokeWidth={Math.max(1, w1 * 0.09)} strokeLinecap="round" opacity={0.45} />;
      })}
      {dobra && <path d={`M ${m.x - nx * wm * 0.4 + (a.x - m.x) * 0.12} ${m.y - ny * wm * 0.4 + (a.y - m.y) * 0.12} q ${(b.x - a.x) * 0.04} ${(b.y - a.y) * 0.04} ${nx * wm * 0.45} ${ny * wm * 0.45}`} stroke={ROUPA_BORDA} strokeWidth={1.4} fill="none" strokeLinecap="round" opacity={0.7} />}
    </g>
  );
};

// ---------- faca: cabo de madeira com rebites, guarda, lâmina com fio e reflexo ----------
const Faca: React.FC<{ m: Pt; ang: number; s?: number }> = ({ m, ang, s = 1 }) => {
  const ux = Math.sin(rad(ang)), uy = -Math.cos(rad(ang)), nx = -uy, ny = ux;
  const pp = (u: number, v: number) => ({ x: m.x + ux * u * s + nx * v * s, y: m.y + uy * u * s + ny * v * s });
  const cabo = [pp(-12, -3.4), pp(-12, 3.4), pp(5, 3.6), pp(5, -3.6)];
  const lam = [pp(6, -3.2), pp(32, -3.4), pp(46, 0.2), pp(6, 4.4)];
  const pts = (q: Pt[]) => q.map((p) => `${p.x},${p.y}`).join(' ');
  return (
    <g>
      <polygon points={pts(cabo)} fill="#3a2a20" stroke={ROUPA_BORDA} strokeWidth={1.6 * s} strokeLinejoin="round" />
      {[-7, -1].map((u) => <circle key={u} cx={pp(u, 0).x} cy={pp(u, 0).y} r={1.1 * s} fill="#b8b0a0" />)}
      <polygon points={pts([pp(4.5, -5), pp(4.5, 5.6), pp(7, 5.6), pp(7, -5)])} fill="#8d939a" stroke={ROUPA_BORDA} strokeWidth={1.2 * s} />
      <polygon points={pts(lam)} fill="#cfd6de" stroke={ROUPA_BORDA} strokeWidth={1.4 * s} strokeLinejoin="round" />
      <polygon points={pts([pp(8, 1.6), pp(44, 0.3), pp(8, 4.2)])} fill="#f4f8fb" opacity={0.85} />
      <line x1={pp(9, -1.8).x} y1={pp(9, -1.8).y} x2={pp(30, -2.2).x} y2={pp(30, -2.2).y} stroke="#8d969f" strokeWidth={0.8 * s} />
    </g>
  );
};

// ---------- mão de luva: palma, quatro dedos e polegar; fechada no cabo da faca ou com o indicador esticado ----------
const Luva: React.FC<{ m: Pt; dir: number; r: number; modo?: 'aberta' | 'punho' | 'dedo'; frente?: 'dedos' | 'tudo' }> = ({ m, dir, r, modo = 'punho' }) => {
  // dir: direção do antebraço -> mão (graus, 0 = para baixo)
  const ux = Math.sin(rad(dir)), uy = Math.cos(rad(dir)), nx = -uy, ny = ux;
  const pp = (u: number, v: number) => ({ x: m.x + (ux * u + nx * v) * r, y: m.y + (uy * u + ny * v) * r });
  const palma = `M ${pp(-0.9, -0.9).x} ${pp(-0.9, -0.9).y} Q ${pp(-1.1, 0).x} ${pp(-1.1, 0).y} ${pp(-0.9, 0.9).x} ${pp(-0.9, 0.9).y} L ${pp(0.7, 1.0).x} ${pp(0.7, 1.0).y} Q ${pp(1.25, 0).x} ${pp(1.25, 0).y} ${pp(0.7, -1.0).x} ${pp(0.7, -1.0).y} Z`;
  const dedos = modo === 'aberta' ? [-0.75, -0.25, 0.25, 0.75].map((v, i) => ({ a: pp(0.8, v), b: pp(2.0 - Math.abs(v) * 0.4 + (i === 1 ? 0.15 : 0), v * 1.1) }))
    : modo === 'dedo' ? [{ a: pp(0.8, -0.6), b: pp(2.4, -0.7) }] : [];
  return (
    <g>
      {/* punho do moletom */}
      <path d={`M ${pp(-1.6, -1.15).x} ${pp(-1.6, -1.15).y} L ${pp(-0.75, -1.05).x} ${pp(-0.75, -1.05).y} L ${pp(-0.75, 1.05).x} ${pp(-0.75, 1.05).y} L ${pp(-1.6, 1.15).x} ${pp(-1.6, 1.15).y} Z`} fill={ROUPA_SOMBRA} stroke={ROUPA_BORDA} strokeWidth={1.6} strokeLinejoin="round" />
      {[-0.5, 0, 0.5].map((v) => <line key={v} x1={pp(-1.5, v).x} y1={pp(-1.5, v).y} x2={pp(-0.85, v).x} y2={pp(-0.85, v).y} stroke={ROUPA_BORDA} strokeWidth={0.8} opacity={0.6} />)}
      <path d={palma} fill={LUVA} stroke={ROUPA_BORDA} strokeWidth={1.8} strokeLinejoin="round" />
      {dedos.map((d, i) => <line key={i} x1={d.a.x} y1={d.a.y} x2={d.b.x} y2={d.b.y} stroke={ROUPA_BORDA} strokeWidth={r * 0.62 + 1.8} strokeLinecap="round" />)}
      {dedos.map((d, i) => <line key={`i${i}`} x1={d.a.x} y1={d.a.y} x2={d.b.x} y2={d.b.y} stroke={LUVA} strokeWidth={r * 0.62} strokeLinecap="round" />)}
      {modo !== 'aberta' && [-0.62, -0.2, 0.22, 0.64].map((v, i) => (modo === 'dedo' && i === 0 ? null : <path key={v} d={`M ${pp(0.55, v - 0.18).x} ${pp(0.55, v - 0.18).y} Q ${pp(1.15, v).x} ${pp(1.15, v).y} ${pp(0.55, v + 0.2).x} ${pp(0.55, v + 0.2).y}`} stroke={ROUPA_BORDA} strokeWidth={1.1} fill="none" />))}
      {/* polegar por cima */}
      <path d={`M ${pp(-0.4, 0.85).x} ${pp(-0.4, 0.85).y} Q ${pp(0.4, 1.35).x} ${pp(0.4, 1.35).y} ${pp(0.75, 0.55).x} ${pp(0.75, 0.55).y}`} stroke={ROUPA_BORDA} strokeWidth={r * 0.55 + 1.8} fill="none" strokeLinecap="round" />
      <path d={`M ${pp(-0.4, 0.85).x} ${pp(-0.4, 0.85).y} Q ${pp(0.4, 1.35).x} ${pp(0.4, 1.35).y} ${pp(0.75, 0.55).x} ${pp(0.75, 0.55).y}`} stroke={LUVA} strokeWidth={r * 0.55} fill="none" strokeLinecap="round" />
      <path d={`M ${pp(-0.6, -0.7).x} ${pp(-0.6, -0.7).y} Q ${pp(0.2, -1.0).x} ${pp(0.2, -1.0).y} ${pp(0.6, -0.6).x} ${pp(0.6, -0.6).y}`} stroke={LUVA_LUZ} strokeWidth={1.2} fill="none" opacity={0.7} />
    </g>
  );
};

// cabeça com capuz (centro do crânio em (0,0)); usada em pé e deitado
// capuz com espessura (borda dobrada), sombra interna, queixo saindo da sombra, cordões com ponteira
export const CabecaCapuz: React.FC<{ boca?: string; olhos?: number; luz?: number; t?: number; cordoes?: boolean }> = ({ boca = 'X', olhos = 1, luz = 0, cordoes = true }) => {
  const [ab, larg] = ABERTURA_BOCA[boca] ?? [0, 0];
  const oy = Math.max(0.12, olhos);
  return (
    <g>
      <defs>
        <radialGradient id="capuzSombra" cx="0.5" cy="0.35" r="0.65"><stop offset="0" stopColor="#000" stopOpacity="0.95" /><stop offset="0.7" stopColor="#07070a" stopOpacity="0.9" /><stop offset="1" stopColor="#1a1c24" stopOpacity="0.9" /></radialGradient>
        <linearGradient id="capuzVol" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={ROUPA_LUZ} /><stop offset="0.35" stopColor={ROUPA} /><stop offset="1" stopColor={ROUPA_SOMBRA} /></linearGradient>
      </defs>
      {/* volume do capuz (com a ponta caída atrás) */}
      <path d="M -38 22 C -46 -14 -34 -50 -2 -52 C 30 -52 46 -22 40 20 C 30 34 -28 34 -38 22 Z" fill="url(#capuzVol)" stroke={ROUPA_BORDA} strokeWidth={TRACO} strokeLinejoin="round" />
      <path d="M 18 -46 C 30 -40 38 -28 40 -12" stroke={ROUPA_BORDA} strokeWidth={1.4} fill="none" opacity={0.7} />
      <path d="M -30 -30 C -34 -14 -34 4 -30 18" stroke={ROUPA_LUZ} strokeWidth={2} fill="none" opacity={0.5} />
      {/* borda dobrada da abertura */}
      <path d="M -27 20 C -32 -8 -22 -34 0 -35 C 22 -34 32 -8 27 20 C 18 28 -18 28 -27 20 Z" fill={ROUPA_SOMBRA} stroke={ROUPA_BORDA} strokeWidth={1.6} />
      {/* rosto na sombra do capuz */}
      <ellipse cx={0} cy={2} rx={21.5} ry={25} fill="url(#capuzSombra)" />
      <path d="M -11 19 Q 0 26 11 19" stroke="#2f2622" strokeWidth={3} fill="none" opacity={0.8} />
      {luz > 0 && <ellipse cx={0} cy={6} rx={17} ry={19} fill="#6b5a4c" opacity={0.35 * luz} />}
      {[-8.5, 8.5].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy={-3} rx={5.2} ry={3.6 * oy} fill="#000" opacity={0.6} />
          <ellipse cx={x} cy={-3} rx={4.2} ry={2.8 * oy} fill="#e8e2d2" />
          {oy > 0.3 && <circle cx={x + (x < 0 ? 0.8 : -0.8)} cy={-3} r={1.6} fill="#0a0a0a" />}
          {oy > 0.3 && <circle cx={x + 1.4} cy={-4} r={0.6} fill="#fff" />}
          <path d={`M ${x - 4.4} ${-3} Q ${x} ${-3 - 3.2 * oy} ${x + 4.4} ${-3}`} stroke="#000" strokeWidth={1.2} fill="none" />
        </g>
      ))}
      <path d="M -13 -9 L -3 -6.2 M 13 -9 L 3 -6.2" stroke="#000" strokeWidth={2} strokeLinecap="round" />
      {ab < 0.05 ? (
        <path d="M -7 11.5 Q 0 10 7 11.5" stroke="#6e5a50" strokeWidth={1.8} strokeLinecap="round" fill="none" />
      ) : (
        <g>
          <ellipse cx={0} cy={11.5} rx={6.5 * larg + 1.5} ry={1 + 5 * ab} fill="#1d0707" stroke="#6e5a50" strokeWidth={1.4} />
          {ab > 0.5 && <rect x={-4.5 * larg} y={11.5 - (1 + 5 * ab) + 0.6} width={9 * larg} height={1.6} fill="#bdb6a6" />}
        </g>
      )}
      {cordoes && [-9, 9].map((x) => (
        <g key={`c${x}`}>
          <path d={`M ${x} 26 Q ${x * 1.1} 40 ${x * 0.9} 52`} stroke="#c8c4ba" strokeWidth={1.8} fill="none" strokeLinecap="round" />
          <rect x={x * 0.9 - 1.3} y={51} width={2.6} height={5} rx={1} fill="#8a8680" />
        </g>
      ))}
    </g>
  );
};

// Intruso inteiro, em pé ou agachado. (x, y) = pés na tela; s = px por unidade local.
export const Intruso: React.FC<{ x: number; y: number; s: number; pose: PoseIntruso; op?: number }> = ({ x, y, s, pose, op = 1 }) => {
  const ag = pose.ag ?? 0, pes = pose.pes ?? 16;
  const quadril = { x: 0, y: -158 + 78 * ag };
  const trA = rad(pose.tronco ?? 0) + rad(10) * ag;
  const pesc = { x: quadril.x + Math.sin(trA) * 132, y: quadril.y - Math.cos(trA) * 132 };
  const ombE = { x: pesc.x - 32, y: pesc.y + 14 }, ombD = { x: pesc.x + 32, y: pesc.y + 14 };
  const peE = { x: -pes - 10 * ag, y: -6 }, peD = { x: pes + 10 * ag, y: -6 };
  const qE = { x: quadril.x - 13, y: quadril.y }, qD = { x: quadril.x + 13, y: quadril.y };
  const pernaE = ik(qE, peE, 82, 76, 1), pernaD = ik(qD, peD, 82, 76, -1);
  const mE0 = pose.mE ?? { x: -40, y: 140 }, mD0 = pose.mD ?? { x: 40, y: 140 };
  const bE = ik(ombE, { x: pesc.x + mE0.x, y: pesc.y + mE0.y }, 72, 66, -1);
  const bD = ik(ombD, { x: pesc.x + mD0.x, y: pesc.y + mD0.y }, 72, 66, mD0.y < 20 ? -1 : 1);
  const cab = { x: pesc.x, y: pesc.y - 40 };
  const dirMao = (b: { meio: Pt; fim: Pt }) => (Math.atan2(b.fim.x - b.meio.x, b.fim.y - b.meio.y) * 180) / Math.PI;
  // tronco do moletom: ombros arredondados, cintura levemente marcada, barra canelada
  const cin = { x: (pesc.x + quadril.x) / 2, y: (pesc.y + quadril.y) / 2 };
  const ux = Math.sin(trA), uy = -Math.cos(trA), nx = -uy, ny = ux; // eixo do tronco (para cima) e normal
  const T = (u: number, v: number) => ({ x: quadril.x + ux * u + nx * v, y: quadril.y + uy * u + ny * v });
  const tp = (q: Pt) => `${q.x} ${q.y}`;
  const tronco = `M ${tp(T(132, -14))} Q ${tp(T(140, -34))} ${tp(T(122, -40))} Q ${tp(T(80, -36))} ${tp(T(36, -32))} Q ${tp(T(10, -33))} ${tp(T(-2, -31))} L ${tp(T(-2, 31))} Q ${tp(T(10, 33))} ${tp(T(36, 32))} Q ${tp(T(80, 36))} ${tp(T(122, 40))} Q ${tp(T(140, 34))} ${tp(T(132, 14))} Z`;
  const bolso = `M ${tp(T(14, -20))} L ${tp(T(14, 20))} L ${tp(T(46, 14))} Q ${tp(T(50, 0))} ${tp(T(46, -14))} Z`;
  const perna = (q: Pt, p: { meio: Pt; fim: Pt }, lado: number, i: number) => (
    <g key={i}>
      <Tubo a={q} m={p.meio} b={p.fim} wa={26} wm={20} wb={17} cor={CALCA} luz={CALCA_LUZ} bojo={0.08} />
      {/* tênis: cabedal, biqueira e sola clara */}
      <path d={`M ${p.fim.x - 10 * lado} ${-12} Q ${p.fim.x - 9 * lado} ${-20} ${p.fim.x + 2 * lado} ${-18} Q ${p.fim.x + 20 * lado} ${-14} ${p.fim.x + 26 * lado} ${-6} L ${p.fim.x + 26 * lado} ${-3} L ${p.fim.x - 12 * lado} ${-3} Z`} fill={TENIS} stroke={ROUPA_BORDA} strokeWidth={TRACO} strokeLinejoin="round" />
      <path d={`M ${p.fim.x - 13 * lado} ${-4} L ${p.fim.x + 27 * lado} ${-4} L ${p.fim.x + 26 * lado} ${0} L ${p.fim.x - 12 * lado} ${0} Z`} fill={SOLA} stroke={ROUPA_BORDA} strokeWidth={1.6} strokeLinejoin="round" />
      <path d={`M ${p.fim.x} -16 l ${6 * lado} 2 M ${p.fim.x + 3 * lado} -17.5 l ${6 * lado} 2`} stroke="#6a6a72" strokeWidth={1.2} />
    </g>
  );
  const braco = (o: Pt, b: { meio: Pt; fim: Pt }, mao: Pt, faca: boolean, dedo: boolean, ang: number) => (
    <g>
      <Tubo a={o} m={b.meio} b={b.fim} wa={25} wm={20} wb={17} cor={ROUPA} luz={ROUPA_LUZ} />
      {faca && <Faca m={mao} ang={ang} />}
      <Luva m={mao} dir={dirMao(b)} r={7.5} modo={dedo ? 'dedo' : 'punho'} />
    </g>
  );
  return (
    <g opacity={op} transform={`translate(${x} ${y}) scale(${s})`}>
      {/* sombra de contato dos dois pés + sombra projetada difusa */}
      <ellipse cx={0} cy={0} rx={70} ry={10} fill="#000" opacity={0.28} />
      <ellipse cx={peE.x - 2} cy={-1} rx={22} ry={5} fill="#000" opacity={0.45} />
      <ellipse cx={peD.x + 2} cy={-1} rx={22} ry={5} fill="#000" opacity={0.45} />
      {perna(qE, pernaE, -1, 0)}
      {perna(qD, pernaD, 1, 1)}
      {/* braço de trás (E) atrás do tronco */}
      {braco(ombE, bE, bE.fim, pose.faca === 'E', false, pose.facaAng ?? 0)}
      <path d={tronco} fill={ROUPA} stroke={ROUPA_BORDA} strokeWidth={TRACO} strokeLinejoin="round" />
      {/* sombreado do lado oposto à luz e luz de recorte do lado da janela */}
      <path d={`M ${tp(T(128, 20))} Q ${tp(T(80, 30))} ${tp(T(4, 28))} L ${tp(T(4, 31))} Q ${tp(T(80, 36))} ${tp(T(122, 40))} Z`} fill={ROUPA_SOMBRA} opacity={0.9} />
      <path d={`M ${tp(T(120, -38))} Q ${tp(T(76, -34))} ${tp(T(10, -31))}`} stroke={ROUPA_LUZ} strokeWidth={3} fill="none" opacity={0.6} strokeLinecap="round" />
      {/* dobras do tecido */}
      <path d={`M ${tp(T(100, -26))} q ${8 * nx} ${8 * ny} ${-14 * ux + 6 * nx} ${-14 * uy + 6 * ny} M ${tp(T(96, 24))} q ${-6 * nx} ${-6 * ny} ${-16 * ux - 4 * nx} ${-16 * uy - 4 * ny} M ${tp(T(64, -8))} q ${6 * ux} ${6 * uy} ${10 * nx} ${10 * ny}`} stroke={ROUPA_BORDA} strokeWidth={1.4} fill="none" opacity={0.7} strokeLinecap="round" />
      {/* bolso canguru e barra canelada */}
      <path d={bolso} fill={ROUPA_SOMBRA} stroke={ROUPA_BORDA} strokeWidth={1.8} strokeLinejoin="round" />
      <path d={`M ${tp(T(16, -18))} L ${tp(T(44, -12))} M ${tp(T(16, 18))} L ${tp(T(44, 12))}`} stroke={ROUPA_LUZ} strokeWidth={1.1} opacity={0.4} />
      <path d={`M ${tp(T(8, -31))} L ${tp(T(8, 31))} L ${tp(T(-2, 31))} L ${tp(T(-2, -31))} Z`} fill={ROUPA_SOMBRA} stroke={ROUPA_BORDA} strokeWidth={1.6} />
      {[-24, -16, -8, 0, 8, 16, 24].map((v) => <line key={v} x1={T(7, v).x} y1={T(7, v).y} x2={T(-1, v).x} y2={T(-1, v).y} stroke={ROUPA_BORDA} strokeWidth={0.8} opacity={0.6} />)}
      {/* costura dos ombros */}
      <path d={`M ${tp(T(124, -36))} Q ${tp(T(112, -30))} ${tp(T(110, -20))} M ${tp(T(124, 36))} Q ${tp(T(112, 30))} ${tp(T(110, 20))}`} stroke={ROUPA_BORDA} strokeWidth={1} strokeDasharray="2 2" fill="none" opacity={0.7} />
      <g transform={`translate(${cab.x} ${cab.y}) rotate(${pose.cab ?? 0})`}>
        <CabecaCapuz boca={pose.boca} olhos={pose.olhos} />
      </g>
      {braco(ombD, bD, bD.fim, pose.faca === 'D', !!pose.dedo, pose.facaAng ?? 0)}
    </g>
  );
};

// Intruso deitado de bruços embaixo da cama, olhando para a câmera: só cabeça, ombros e braços.
// Os braços são tubos com cotovelo (ombro -> cotovelo -> mão), apoiados no chão.
export const IntrusoDeitado: React.FC<{ x: number; y: number; s: number; boca?: string; olhos?: number; luz?: number; maoD?: Pt; maoE?: Pt; faca?: boolean; escuro?: number; semBracoD?: boolean }> = ({ x, y, s, boca, olhos, luz = 0, maoD, maoE, faca, escuro = 0, semBracoD }) => {
  const oE = { x: x - 40 * s, y: y + 24 * s }, oD = { x: x + 40 * s, y: y + 24 * s };
  const mD = maoD ?? { x: x + 52 * s, y: y + 46 * s }, mE = maoE ?? { x: x - 52 * s, y: y + 46 * s };
  const cot = (o: Pt, m: Pt, lado: number) => ({ x: (o.x + m.x) / 2 + lado * 16 * s, y: Math.max(o.y, m.y) + 8 * s });
  return (
    <g>
      <ellipse cx={x} cy={y + 50 * s} rx={90 * s} ry={14 * s} fill="#000" opacity={0.45} />
      <path d={`M ${x - 64 * s} ${y + 44 * s} Q ${x - 66 * s} ${y + 14 * s} ${x - 30 * s} ${y + 10 * s} L ${x + 30 * s} ${y + 10 * s} Q ${x + 66 * s} ${y + 14 * s} ${x + 64 * s} ${y + 44 * s} Z`} fill={ROUPA} stroke={ROUPA_BORDA} strokeWidth={TRACO * s} strokeLinejoin="round" />
      <path d={`M ${x - 56 * s} ${y + 22 * s} Q ${x - 40 * s} ${y + 16 * s} ${x - 24 * s} ${y + 18 * s}`} stroke={ROUPA_LUZ} strokeWidth={2.5 * s} fill="none" opacity={0.55} />
      {([[oE, mE, -1], [oD, mD, 1]] as Array<[Pt, Pt, number]>).filter((_, i) => !(i === 1 && semBracoD)).map(([o, m, lado], i) => (
        <g key={i}>
          <Tubo a={o} m={cot(o, m, lado)} b={m} wa={24 * s} wm={20 * s} wb={17 * s} cor={ROUPA} luz={ROUPA_LUZ} traco={TRACO * s} />
          <Luva m={m} dir={lado * 60} r={8 * s} modo="aberta" />
        </g>
      ))}
      {faca && <Faca m={mD} ang={-60} s={s} />}
      <g transform={`translate(${x} ${y}) scale(${s})`}><CabecaCapuz boca={boca} olhos={olhos} luz={luz} cordoes={false} /></g>
      {escuro > 0 && <ellipse cx={x} cy={y + 15 * s} rx={95 * s} ry={70 * s} fill="#000" opacity={escuro} />}
    </g>
  );
};

// Mão de luva AGARRANDO um tubo (tornozelo): a palma e o polegar ficam atrás do tubo, os quatro dedos
// passam pela frente e se fecham. Desenhe <MaoAgarra parte="tras"/> antes da perna e parte="frente" depois.
// a = centro do tornozelo na tela; dir = direção da perna (graus, 0 = para baixo); w = largura da perna; fecha 0..1.
export const MaoAgarra: React.FC<{ a: Pt; dir: number; w: number; r: number; fecha: number; parte: 'tras' | 'frente'; de: number }> = ({ a, dir, w, r, fecha, parte, de }) => {
  const ux = Math.sin(rad(dir)), uy = Math.cos(rad(dir)), nx = -uy, ny = ux;
  const lado = de; // de que lado da perna vem o braço (+1/-1 na normal)
  const pp = (u: number, v: number) => ({ x: a.x + ux * u + nx * v, y: a.y + uy * u + ny * v });
  if (parte === 'tras') {
    const pc = pp(0, lado * (w * 0.5 + r * 0.55));
    return (
      <g>
        <ellipse cx={pc.x} cy={pc.y} rx={r * 1.15} ry={r * 0.95} fill={LUVA} stroke={ROUPA_BORDA} strokeWidth={1.8} transform={`rotate(${-dir} ${pc.x} ${pc.y})`} />
      </g>
    );
  }
  // dedos: da borda do lado do braço até o outro lado da perna, curvando com o fechamento
  const alcance = w * (0.15 + 0.95 * fecha);
  return (
    <g>
      {[-0.75, -0.25, 0.25, 0.75].map((k, i) => {
        const u = k * r * 0.9;
        const ini = pp(u, lado * (w * 0.5 + r * 0.25));
        const fim = pp(u + r * 0.12, lado * (w * 0.5 - alcance));
        const ctrl = pp(u - r * 0.25, lado * (w * 0.5 - alcance * 0.5));
        const d = `M ${ini.x} ${ini.y} Q ${ctrl.x} ${ctrl.y} ${fim.x} ${fim.y}`;
        return (
          <g key={i}>
            <path d={d} stroke={ROUPA_BORDA} strokeWidth={r * 0.5 + 2} fill="none" strokeLinecap="round" />
            <path d={d} stroke={i % 2 ? LUVA : '#38383f'} strokeWidth={r * 0.5} fill="none" strokeLinecap="round" />
          </g>
        );
      })}
      <path d={`M ${pp(-r * 0.9, lado * (w * 0.5 + r * 0.1)).x} ${pp(-r * 0.9, lado * (w * 0.5 + r * 0.1)).y} L ${pp(r * 0.9, lado * (w * 0.5 + r * 0.1)).x} ${pp(r * 0.9, lado * (w * 0.5 + r * 0.1)).y}`} stroke={LUVA_LUZ} strokeWidth={1.2} opacity={0.6} />
    </g>
  );
};

// coração desenhado de caneta (contorno), centro (0,0), largura ~2*r
export const coracaoPath = (r: number) => `M 0 ${r * 0.9} C ${-r * 1.3} ${-r * 0.1} ${-r * 0.85} ${-r * 1.05} 0 ${-r * 0.45} C ${r * 0.85} ${-r * 1.05} ${r * 1.3} ${-r * 0.1} 0 ${r * 0.9} Z`;

// Mão humana pálida vista pela palma. (x, y) = centro da palma; ang = direção dos dedos (0 = para cima); esc = px por unidade.
export const MaoPalida: React.FC<{ x: number; y: number; ang?: number; esc: number; longos?: number; coracao?: number; tipo?: 'falsa' | 'mae'; manga?: boolean; tremor?: number }> = ({ x, y, ang = 0, esc, longos = 1, coracao = 0, tipo = 'falsa', manga = true, tremor = 0 }) => {
  const pele = tipo === 'falsa' ? '#cbc6bb' : '#e7c2a0', sombra = tipo === 'falsa' ? '#8f8a80' : '#b88d6c';
  const unha = tipo === 'falsa' ? '#5d5348' : '#d9a08c';
  const dedos = [[-13, 25], [-4.4, 29], [4.4, 28], [13, 22]];
  return (
    <g transform={`translate(${x} ${y}) rotate(${ang}) scale(${esc})`}>
      {manga && <path d="M -22 16 L 22 16 L 26 110 L -26 110 Z" fill={tipo === 'falsa' ? '#a596b8' : '#b6a6c8'} />}
      {manga && <path d="M -17 10 L 17 10 L 19 30 L -19 30 Z" fill={pele} />}
      {dedos.map(([dx, l], i) => {
        const L = l * longos, w = 7.6;
        const cur = (tipo === 'falsa' ? 3 : 1.2) * Math.sin(i * 1.7 + tremor);
        const nos = longos > 1.3 ? [0.3, 0.55, 0.78] : [0.45, 0.75];
        return (
          <g key={i}>
            <path d={`M ${dx} -14 Q ${dx + cur} ${-14 - L * 0.55} ${dx + cur * 1.6} ${-14 - L}`} stroke={pele} strokeWidth={w} strokeLinecap="round" fill="none" />
            {nos.map((u, j) => <line key={j} x1={dx + cur * u * 1.3 - 2.4} y1={-14 - L * u} x2={dx + cur * u * 1.3 + 2.4} y2={-14 - L * u} stroke={sombra} strokeWidth={0.9} />)}
            <ellipse cx={dx + cur * 1.6} cy={-14 - L + 3} rx={2.6} ry={3.4} fill={unha} />
          </g>
        );
      })}
      <path d="M -19 -2 Q -32 -10 -36 -26" stroke={pele} strokeWidth={8.4} strokeLinecap="round" fill="none" />
      <ellipse cx={0} cy={0} rx={20} ry={21} fill={pele} />
      <path d="M -14 4 Q 0 12 14 -2 M -10 -8 Q 2 -4 12 -12" stroke={sombra} strokeWidth={1.1} fill="none" opacity={0.8} />
      {coracao > 0 && <path d={coracaoPath(8.5)} transform="translate(0 0)" stroke="#2754c9" strokeWidth={2.1} fill="none" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - coracao} />}
    </g>
  );
};

// Mão do protagonista (primeira pessoa): braço preto da borda da tela até a "mão" redonda, com o coração azul.
export const MaoPOV: React.FC<{ de: Pt; mao: Pt; r: number; coracao?: number; fechada?: number }> = ({ de, mao, r, coracao = 1, fechada = 0 }) => (
  <g>
    <line x1={de.x} y1={de.y} x2={mao.x} y2={mao.y} stroke="#000" strokeWidth={r * 1.05} strokeLinecap="round" />
    <ellipse cx={mao.x} cy={mao.y} rx={r} ry={r * (1 - 0.25 * fechada)} fill="#000" />
    {coracao > 0 && fechada < 0.6 && (
      <path d={coracaoPath(r * 0.42)} transform={`translate(${mao.x} ${mao.y})`} stroke="#79b2ff" strokeWidth={r * 0.075} fill="none" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - coracao} opacity={1 - fechada} />
    )}
  </g>
);

// Quatro dedos pálidos curvados na borda da porta (vistos de dentro do quarto). (x, y) = ponto da borda do dedo de cima.
export const DedosBorda: React.FC<{ x: number; y: number; esc: number; entra?: number; longos?: number }> = ({ x, y, esc, entra = 1, longos = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${esc})`}>
    {[0, 1, 2, 3].map((i) => {
      const yy = i * 9.5 - (i === 3 ? 1 : 0), L = (14 + (i === 1 || i === 2 ? 3 : 0)) * longos * entra;
      return (
        <g key={i}>
          <path d={`M 3 ${yy} Q ${-L * 0.6} ${yy - 2} ${-L} ${yy + 3}`} stroke="#cbc6bb" strokeWidth={7.2} strokeLinecap="round" fill="none" />
          <line x1={-L * 0.45} y1={yy - 3} x2={-L * 0.45} y2={yy + 3} stroke="#8f8a80" strokeWidth={0.8} />
          {entra > 0.3 && <ellipse cx={-L + 1.5} cy={yy + 2.6} rx={2.8} ry={2.2} fill="#5d5348" />}
        </g>
      );
    })}
  </g>
);
