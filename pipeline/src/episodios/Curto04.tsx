import React from 'react';
import { AbsoluteFill, useCurrentFrame, Audio, staticFile, Easing } from 'remotion';
import { StickChains, maosChains } from '../biblioteca/StickChains';
import type { Angulos } from '../biblioteca/Stickman';
import { Banheiro, Sala, type Ator3D } from '../biblioteca/cenarios3d/CasaEspelho';
import { Cam, proj, V3 } from '../biblioteca/cenarios3d/motor3d';
import { Grao } from '../biblioteca/Efeitos';
import DADOS from './curto04-dados.json';

// ---------------------------------------------------------------------------
// CURTO-04 "O espelho" — Short 1080x1920, 30 fps, ~60 s. Narração ElevenLabs do joao.
// Protagonista = stickman com cabeça de trollface (marca do canal). O reflexo é o mesmo boneco
// visto pelo espelho; planos de costas mostram a nuca dele e o reflexo à frente.
// Tempos em scripts/som/curto04_mix.py -> curto04-dados.json.
// ---------------------------------------------------------------------------
const W = 1080, H = 1920, FPS = 30;
const L = DADOS.linha;
export const CURTO04_FRAMES = Math.ceil(L.fim * FPS);
const TOCS = L.tocs;
const P = (x: number, y: number, z: number): V3 => ({ x, y, z });
const clamp = (u: number) => Math.min(1, Math.max(0, u));
const sm = Easing.bezier(0.45, 0, 0.3, 1);
const rampa = (t: number, a: number, d: number) => sm(clamp((t - a) / d));
const pulsos = (t: number, lista: number[], dur: number) => lista.reduce((s, b) => s + (t >= b && t < b + dur ? 1 - (t - b) / dur : 0), 0);

// ---------------- poses ----------------
type Pz = { tronco: number; cabeca: number; bE: [number, number]; bD: [number, number]; pE: [number, number]; pD: [number, number]; frente?: 'bE' | 'bD' };
const BASE: Pz = { tronco: 0, cabeca: 0, bE: [-17, 6], bD: [17, -6], pE: [-5, 1], pD: [5, -1] };
const escovando = (t: number, vel = 1): Pz => ({ ...BASE, bD: [36 + 4 * Math.sin(t * 26 * vel), 140 + 13 * Math.sin(t * 26 * vel + 0.6)], frente: 'bD' });
const ESCOVA_PARADA: Pz = { ...BASE, bD: [36, 140], frente: 'bD' };
const TATEANDO: Pz = { ...BASE, bE: [-96, 8], bD: [30, -10] };
const BRACOS_ALTO: Pz = { ...BASE, bE: [-155, -8], bD: [155, 8], cabeca: -4 };
const ENCOLHIDO: Pz = { ...BASE, bE: [-60, 120], bD: [60, -120], tronco: 0, cabeca: 6 };
const viva = (p: Pz, t: number, medo = 0): Angulos => {
  const r = Math.sin(t * 2.8), r2 = Math.sin(t * 1.9 + 1.3);
  const tr = medo * Math.sin(t * 58) * 1.5;
  return { tronco: p.tronco + 1.0 * r2 + tr * 0.4, cabeca: p.cabeca + 1.6 * r2 + tr, bE: [p.bE[0] + 2 * r, p.bE[1] + 2 * r], bD: [p.bD[0] + 2 * r, p.bD[1] - 2 * r], pE: p.pE, pD: p.pD, frente: p.frente } as unknown as Angulos;
};
const mistura = (a: Pz, b: Pz, k: number): Pz => {
  const l = (x: number, y: number) => x + (y - x) * k;
  return { tronco: l(a.tronco, b.tronco), cabeca: l(a.cabeca, b.cabeca), bE: [l(a.bE[0], b.bE[0]), l(a.bE[1], b.bE[1])], bD: [l(a.bD[0], b.bD[0]), l(a.bD[1], b.bD[1])], pE: [l(a.pE[0], b.pE[0]), l(a.pE[1], b.pE[1])], pD: [l(a.pD[0], b.pD[0]), l(a.pD[1], b.pD[1])], frente: k > 0.5 ? b.frente : a.frente };
};

// ---------------- figura no mundo ----------------
type Fig = {
  x: number; z: number; y0?: number; alt?: number; ang: Angulos; rosto?: string; costas?: boolean; escova?: boolean;
  cabecaBaixa?: number; semBraco?: 'bE' | 'bD'; corteY?: number; tremor?: number; deitado?: number; opac?: number; id: string;
  bracoAte?: V3[];        // braços próprios (do ombro até estes pontos do mundo)
};
const figura = (cam: Cam, f: Fig): Ator3D => {
  const pe = proj(cam, P(f.x, f.y0 ?? 0, f.z));
  const escala = ((f.alt ?? 175) * pe.s) / (345 * (H / 1080));
  const s = (H / 1080) * escala;
  const tx = pe.x;
  let corte: React.ReactNode = null;
  let clip: string | undefined;
  if (f.corteY !== undefined) {
    const c = proj(cam, P(f.x, f.corteY, f.z));
    clip = `corte-${f.id}`;
    corte = <defs><clipPath id={clip}><rect x={0} y={0} width={W} height={c.y} /></clipPath></defs>;
  }
  const g = maosChains(f.ang);
  const ombro = { x: tx + g.ombro.x * s, y: pe.y + g.ombro.y * s };
  const corpo = (
    <StickChains x={tx / W} y={pe.y / H} escala={escala} largura={W} altura={H} angulos={f.ang} rosto={f.costas ? undefined : f.rosto} costas={f.costas}
      escova={f.escova} cabecaBaixa={f.cabecaBaixa} semBraco={f.semBraco} opacidade={f.opac ?? 1} />
  );
  const bracos = (f.bracoAte ?? []).map((m, i) => {
    const q = proj(cam, m);
    const cot = { x: (ombro.x + q.x) / 2 + (i === 0 ? -1 : 1) * 18 * s, y: (ombro.y + q.y) / 2 + 10 * s };
    return <path key={i} d={`M${ombro.x} ${ombro.y} L${cot.x} ${cot.y} L${q.x} ${q.y}`} stroke="#000" strokeWidth={0.065 * 150 * s} strokeLinecap="round" strokeLinejoin="round" fill="none" />;
  });
  const sombra = <ellipse cx={pe.x} cy={pe.y + 1} rx={26 * pe.s} ry={6 * pe.s} fill="#000" opacity={0.4} />;
  if (f.deitado) {
    // deitado no chão de verdade: o corpo vai dos pés (x) até a cabeça (x + altura) ao longo do eixo x do mundo,
    // então a perspectiva do chão vale e nada do cenário fica "dentro" dele
    const alt = f.alt ?? 175, ergue = 1 - f.deitado;
    const cab = proj(cam, P(f.x + alt * (1 - ergue * 0.5), -alt * ergue * 0.8, f.z));
    const vx = cab.x - pe.x, vy = cab.y - pe.y, len = Math.hypot(vx, vy);
    const esc = len / (345 * (H / 1080));
    const ang = (Math.atan2(vx, -vy) * 180) / Math.PI;
    const meio = proj(cam, P(f.x + alt / 2, 0, f.z));
    const deitadoEl = (
      <g>
        <ellipse cx={(pe.x + cab.x) / 2} cy={(pe.y + cab.y) / 2 + 4} rx={len * 0.55} ry={Math.max(6, 18 * meio.s)} fill="#000" opacity={0.35} transform={`rotate(${ang - 90} ${(pe.x + cab.x) / 2} ${(pe.y + cab.y) / 2})`} />
        <g transform={`rotate(${ang} ${pe.x} ${pe.y})`}>
          <StickChains x={pe.x / W} y={pe.y / H} escala={esc} largura={W} altura={H} angulos={f.ang} rosto={f.rosto} opacidade={f.opac ?? 1} />
        </g>
      </g>
    );
    return { prof: meio.prof, el: deitadoEl };
  }
  const el = (
    <g clipPath={clip ? `url(#${clip})` : undefined}>
      {corte}
      {f.y0 === undefined && sombra}{bracos}{corpo}
    </g>
  );
  return { prof: pe.prof, el };
};

// marca de mão (palma + dedos) colada no vidro do espelho, em coordenadas do mundo
const MaoVidro: React.FC<{ cam: Cam; x: number; y: number; z?: number; op?: number; embacado?: number; escala?: number }> = ({ cam, x, y, z = -0.4, op = 1, embacado = 1, escala = 1 }) => {
  const c = proj(cam, P(x, y, z)), s = c.s * escala;
  const dedos = [[-3.6, -9.5, -0.25], [-1.2, -11, -0.08], [1.3, -10.6, 0.06], [3.6, -8.6, 0.22], [-6.2, -2.5, -0.9]];
  return (
    <g opacity={op}>
      <ellipse cx={c.x} cy={c.y + 1 * s} rx={14 * s} ry={16 * s} fill="#dfeee9" opacity={0.16 * embacado} style={{ filter: 'blur(6px)' }} />
      <ellipse cx={c.x} cy={c.y} rx={4.6 * s} ry={5.4 * s} fill="#050505" />
      {dedos.map(([dx, dy, a], i) => (
        <line key={i} x1={c.x + dx * 0.4 * s} y1={c.y - 2 * s} x2={c.x + dx * s} y2={c.y + dy * s} stroke="#050505" strokeWidth={2.3 * s} strokeLinecap="round" transform={`rotate(${a * 20} ${c.x} ${c.y})`} />
      ))}
    </g>
  );
};

// ---------------- planos ----------------
// Mistura de planos (pedido do joao): de costas só em alguns; o resto é de frente, reação,
// primeira pessoa (com braços e o ambiente) e detalhes.
type Plano = { t: number; cena: 'banho' | 'chao' | 'sala'; de: number[]; para: number[]; focal?: number; nome: string };
const ZR = -95, XR = -12;          // onde ele está no banheiro (de frente para o espelho)
const XREF = XR + 18;              // o reflexo fica um pouco deslocado: nunca some atrás da cabeça dele
const OLHO = -158;                 // altura do olho dele
const XS = 70, ZS = 0;             // onde ele senta no sofá
// [x, y, z, yaw, pitch]
const PL: Plano[] = [
  { t: 0, cena: 'banho', nome: 'detalhe-celular', de: [-38, -128, -78, 0, 0.82], para: [-39, -124, -74, 0, 0.86], focal: 950 },
  { t: 1.62, cena: 'banho', nome: 'costas-largo', de: [36, -168, -292, 0, 0.05], para: [32, -166, -270, 0, 0.05], focal: 880 },
  { t: L.parou - 0.25, cena: 'banho', nome: 'pov-escova', de: [XR, OLHO, ZR + 10, 0, 0.06], para: [XR, OLHO, ZR + 14, 0, 0.06], focal: 820 },
  { t: L.avo, cena: 'banho', nome: 'frente-pelo-espelho', de: [XR + 4, -148, -6, Math.PI, 0.02], para: [XR + 4, -150, -14, Math.PI, 0.02], focal: 700 },
  { t: L.olhos_dele, cena: 'banho', nome: 'rosto-reflexo', de: [44, -152, -88, -0.1, 0.0], para: [38, -151, -80, -0.1, 0.0], focal: 1000 },
  { t: L.sai, cena: 'banho', nome: 'olhos-reflexo', de: [36, -150, -70, -0.08, 0.0], para: [33, -150, -56, -0.08, 0.0], focal: 1000 },
  { t: L.baixei, cena: 'banho', nome: 'costas-medio', de: [28, -170, -268, 0, 0.06], para: [27, -169, -258, 0, 0.06], focal: 860 },
  { t: L.pia, cena: 'banho', nome: 'pov-pia', de: [XR, OLHO + 6, ZR + 10, 0, 0.98], para: [XR, OLHO + 8, ZR + 12, 0, 1.0], focal: 820 },
  { t: L.canto, cena: 'banho', nome: 'pov-pia-canto', de: [XR, OLHO + 6, ZR + 12, 0, 0.66], para: [XR, OLHO + 6, ZR + 12, 0, 0.6], focal: 820 },
  { t: L.por_dentro, cena: 'banho', nome: 'costas-mao-no-vidro', de: [30, -170, -262, 0, 0.06], para: [29, -170, -254, 0, 0.06], focal: 860 },
  { t: TOCS[0] - 0.08, cena: 'banho', nome: 'detalhe-tocs', de: [-14, -146, -74, 0.04, -0.02], para: [-14, -146, -70, 0.04, -0.02], focal: 950 },
  { t: L.entao, cena: 'banho', nome: 'reacao-frente', de: [XR + 2, -146, -8, Math.PI, -0.02], para: [XR + 2, -147, -16, Math.PI, -0.02], focal: 900 },
  { t: L.me_ajuda, cena: 'banho', nome: 'reflexo-pede', de: [42, -150, -88, -0.1, 0.0], para: [36, -150, -80, -0.1, 0.0], focal: 1000 },
  { t: L.ontem, cena: 'chao', nome: 'flashback-chao', de: [22, -30, -300, 0, -0.06], para: [26, -30, -292, 0, -0.06], focal: 820 },
  { t: L.acordei, cena: 'chao', nome: 'flashback-acorda', de: [24, -185, -275, 0, 0.7], para: [24, -180, -268, 0, 0.74], focal: 780 },
  { t: L.olha, cena: 'banho', nome: 'pov-olha', de: [XR, OLHO + 6, ZR + 12, 0, 0.55], para: [XR, OLHO + 6, ZR + 16, 0, 0.5], focal: 820 },
  { t: L.fechei, cena: 'banho', nome: 'pov-olhos-fechando', de: [XR, OLHO, ZR + 10, 0, 0.08], para: [XR, OLHO, ZR + 8, 0, 0.08], focal: 820 },
  { t: L.fechei + 0.95, cena: 'banho', nome: 'frente-sai', de: [XR + 6, -150, -6, Math.PI, 0.03], para: [XR + 6, -150, -6, Math.PI, 0.03], focal: 640 },
  { t: L.sala, cena: 'sala', nome: 'pov-lencol', de: [-237, -160, 196, 0, -0.04], para: [-237, -160, 204, 0, -0.04], focal: 820 },
  { t: L.virei, cena: 'sala', nome: 'pov-retrato', de: [115, -64, 212, 0, 0.05], para: [115, -63, 222, 0, 0.05], focal: 1000 },
  { t: L.cortina, cena: 'sala', nome: 'pov-cortina', de: [232, -160, 196, 0, -0.02], para: [232, -160, 204, 0, -0.02], focal: 820 },
  { t: L.sentei, cena: 'sala', nome: 'frente-sofa', de: [XS - 10, -132, 240, Math.PI, 0.04], para: [XS - 8, -130, 215, Math.PI, 0.04], focal: 900 },
  { t: L.frente, cena: 'sala', nome: 'pov-joelhos', de: [XS, -126, ZS + 2, 0, 0.44], para: [XS, -126, ZS + 10, 0, 0.4], focal: 820 },
  { t: L.tela, cena: 'sala', nome: 'tela-perto', de: [XS - 20, -120, 110, 0, 0.0], para: [XS - 20, -120, 140, 0, 0.0], focal: 1000 },
  { t: L.de_pe, cena: 'sala', nome: 'reacao-sofa', de: [XS, -146, 92, Math.PI, 0.0], para: [XS, -146, 80, Math.PI, 0.0], focal: 1050 },
  { t: L.de_pe + 0.9, cena: 'sala', nome: 'costas-tv', de: [-20, -160, -330, 0, 0.0], para: [-18, -158, -310, 0, 0.0], focal: 1000 },
  { t: L.olhando, cena: 'sala', nome: 'olhos-tv', de: [XS, -140, 170, 0, 0], para: [XS, -140, 250, 0, 0], focal: 1400 },
];
export const PLANOS_CURTO04 = PL.map((p) => ({ t: p.t, nome: p.nome }));
const FIM = L.fim;
const planoEm = (t: number) => { let i = 0; for (let k = 0; k < PL.length; k++) if (t >= PL[k].t) i = k; return { p: PL[i], fim: i + 1 < PL.length ? PL[i + 1].t : FIM }; };

// ---------------- personagens no banheiro ----------------
const banhoAtores = (cam: Cam, t: number, plano: string) => {
  const atores: Ator3D[] = [], reflexo: Ator3D[] = [];
  let noVidro: React.ReactNode = null;
  const pov = plano.startsWith('pov') || plano === 'detalhe-celular';
  const deFrente = plano.startsWith('frente') || plano.startsWith('reacao');
  // --- ele (mundo real) ---
  const parouEle = L.avo + 1.2;     // ele também para de escovar, devagar, quando percebe
  let poseEle: Pz = t < parouEle ? escovando(t) : mistura(ESCOVA_PARADA, BASE, rampa(t, L.olhos_dele + 0.3, 0.6));
  let zEle = ZR, xEle = XR;
  const cb = rampa(t, L.baixei + 0.15, 0.55);
  const medo = t > L.canto ? 1 : t > L.avo ? 0.4 : 0;
  if (t >= L.fechei + 0.95) {                         // sai de costas tateando a parede
    const u = clamp((t - L.fechei - 0.95) / (L.sala - L.fechei - 1.0));
    zEle = ZR - 140 * sm(u); xEle = XR - 50 * sm(u);
    poseEle = mistura(BASE, TATEANDO, rampa(t, L.fechei + 0.95, 0.3));
    const passo = Math.sin(u * Math.PI * 6);
    poseEle = { ...poseEle, pE: [-5 + 10 * passo, 1 + 12 * Math.max(0, passo)], pD: [5 - 10 * passo, -1 - 12 * Math.max(0, -passo)] };
  } else if (t > L.entao && t < L.ontem) poseEle = mistura(BASE, ENCOLHIDO, rampa(t, L.entao, 0.5));
  const angEle = viva(poseEle, t, medo);
  let rostoEle = t < L.avo + 1.6 ? 'r09-inexpressivo' : 'r07-tenso';
  if (t > L.entao) rostoEle = 'r03-apavorado';
  if (t > L.fechei) rostoEle = 'r07-tenso';
  if (!pov) atores.push(figura(cam, { id: 'ele', x: xEle, z: zEle, ang: angEle, costas: !deFrente, rosto: rostoEle, escova: t < L.olhos_dele + 0.6, cabecaBaixa: deFrente ? 0 : cb }));

  // --- o reflexo (mundo espelhado, z positivo) ---
  let zRef = -ZR, rosto = 'r09-inexpressivo';
  let poseRef: Pz = t < L.parou + 0.15 ? escovando(t) : ESCOVA_PARADA;
  if (t > L.olhos_dele + 0.4) poseRef = mistura(ESCOVA_PARADA, BASE, rampa(t, L.olhos_dele + 0.4, 0.9));
  if (t > L.sai + 0.35) rosto = 'r11-sinistro';
  let semBraco: 'bE' | 'bD' | undefined, bracoAte: V3[] | undefined;
  const palma = P(XREF - 26, -150, 0.5);
  const aproxima = rampa(t, L.mao - 0.4, 1.0);
  if (t > L.mao - 0.4) {
    zRef = -ZR - (-ZR - 38) * aproxima;
    semBraco = 'bE';
    const fase = TOCS.map((b) => (t > b - 0.22 && t < b + 0.2 ? 1 - Math.abs(t - b) / 0.22 : 0)).reduce((a, b) => Math.max(a, b), 0);
    const recuo = t > TOCS[0] - 0.3 && t < TOCS[2] + 0.25 ? 12 * (1 - clamp(fase)) : 0;
    bracoAte = [P(palma.x, palma.y, palma.z + recuo)];
    const marca = t > L.mao + 0.35 ? 1 : 0;
    noVidro = <MaoVidro cam={cam} x={palma.x} y={palma.y} op={marca * (t > TOCS[0] - 0.3 && t < TOCS[2] + 0.25 ? 0.35 + 0.65 * clamp(fase * 1.5) : 1)} embacado={0.6 + 0.4 * Math.sin(t * 2)} />;
  }
  if (t > L.entao + 0.6) rosto = 'r08-triste';
  if (t > L.me_ajuda) {
    bracoAte = [P(palma.x, palma.y, palma.z), P(XREF + 4, -152, 0.5)];
    noVidro = <>{noVidro}<MaoVidro cam={cam} x={XREF + 4} y={-152} op={1} /></>;
  }
  if (t > L.eu_sou) rosto = 'r02-abatido';
  if (t > L.olha) { zRef = 38 - 18 * rampa(t, L.olha, 1.0); rosto = 'r08-triste'; }
  if (t > L.so_uma + 0.38 && t < L.so_uma + 0.48) rosto = 'r04-sombrio';   // flash de 3 quadros
  if (t > L.fechei + 0.95) rosto = 'r09-inexpressivo';                    // ele sai; o reflexo fica
  const duas = bracoAte && bracoAte.length === 2;
  const poseR = duas ? { ...poseRef, bE: [-17, 6] as [number, number], bD: [17, -6] as [number, number], frente: undefined } : poseRef;
  reflexo.push(figura(cam, { id: 'ref', x: XREF, z: zRef, ang: viva(poseR, t + 0.35, 0), rosto, escova: t < L.olhos_dele + 1.3, semBraco: duas ? undefined : semBraco, bracoAte }));
  return { atores, reflexo, noVidro };
};

// flashback: ele caído no chão do banheiro; no espelho, alguém de pé
const chaoAtores = (cam: Cam, t: number) => {
  const acorda = rampa(t, L.acordei + 0.2, 0.5);
  const ele = figura(cam, { id: 'caido', x: -60, z: -125, ang: viva(mistura(BASE, ENCOLHIDO, acorda * 0.5), t, acorda), rosto: acorda > 0.3 ? 'r01-chocado' : 'r09-inexpressivo', deitado: 1 - 0.12 * acorda });
  const dePe = figura(cam, { id: 'quem', x: -10, z: 70, ang: viva(BASE, t), rosto: 'r09-inexpressivo' });
  return { atores: [ele], reflexo: [dePe] };
};

// ---------------- sala ----------------
const salaAtores = (cam: Cam, t: number, plano: string) => {
  const atores: Ator3D[] = [], refl: Ator3D[] = [];
  const pov = plano.startsWith('pov');
  const deFrente = plano.startsWith('frente') || plano.startsWith('reacao');
  const desce = plano === 'frente-sofa' ? rampa(t, L.sentei + 0.1, 0.5) : 1;
  const medo = t > L.de_pe ? 1 : 0.35;
  if (!pov && plano !== 'pov-retrato') {
    const y0 = -54 + 74 * desce;
    const rosto = t > L.de_pe ? 'r03-apavorado' : 'r07-tenso';
    atores.push(figura(cam, { id: 'sentado', x: XS, z: ZS - 8, y0, ang: viva({ ...BASE, bE: [-28, 40], bD: [28, -40] }, t, medo), costas: !deFrente, rosto, corteY: -44 }));
    if (deFrente && desce > 0.9) {   // coxas e canelas aparecendo na frente do assento
      for (const dx of [-9, 9]) {
        const a = proj(cam, P(XS + dx, -46, ZS - 4)), b = proj(cam, P(XS + dx * 1.3, -46, ZS + 40)), c = proj(cam, P(XS + dx * 1.3, -2, ZS + 46));
        const w = 0.065 * 150 * (H / 1080) * ((175 * b.s) / (345 * (H / 1080)));
        atores.push({ prof: b.prof - 2, el: <path d={`M${a.x} ${a.y} L${b.x} ${b.y} L${c.x} ${c.y} l${dx > 0 ? 14 : -14} 0`} stroke="#000" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" fill="none" /> });
      }
    }
  }
  // reflexo na tela preta: sentado igual... até ficar de pé
  const levanta = rampa(t, L.de_pe + 0.35, 0.8);
  const zr = 2 * 291.5 - (ZS + 40 * levanta);
  const rostoR = t > L.de_pe + 0.2 ? 'r04-sombrio' : 'r07-tenso';
  refl.push(figura(cam, { id: 'tv', x: XS, z: zr, y0: 20 * (1 - levanta), ang: viva(BASE, t + 0.3, 0), rosto: rostoR, corteY: levanta > 0.98 ? undefined : -44 + 44 * levanta }));
  return { atores, refl };
};

// ---------------- primeira pessoa: braços dele entrando no quadro ----------------
type Pt2 = [number, number];
const BracoPOV: React.FC<{ de: Pt2; cot?: Pt2; ate: Pt2; w?: number }> = ({ de, cot, ate, w = 70 }) => (
  <g>
    <path d={`M${de[0]} ${de[1]} ${cot ? `L${cot[0]} ${cot[1]}` : ''} L${ate[0]} ${ate[1]}`} stroke="#000" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    <circle cx={ate[0]} cy={ate[1]} r={w * 0.62} fill="#000" />
  </g>
);
const tela = (cam: Cam, p: V3): Pt2 => { const q = proj(cam, p); return [q.x, q.y]; };

const povOverlay = (cam: Cam, t: number, plano: string): React.ReactNode => {
  const tr = (k: number) => Math.sin(t * 47 + k) * 4 * (t > L.canto ? 1 : 0.3);
  switch (plano) {
    case 'pov-escova': {   // escovando: o antebraço sobe pelo canto de baixo
      const o = Math.sin(t * 26) * 24, para = t > L.parou + 0.6 ? 0 : 1;
      const mao: Pt2 = [W * 0.6 + o * para, H * 0.95];
      return <g><BracoPOV de={[W * 1.05, H * 1.12]} ate={mao} w={88} />
        <path d={`M${mao[0]} ${mao[1]} L${mao[0] - 150} ${mao[1] + 40}`} stroke="#d8e6f2" strokeWidth={26} strokeLinecap="round" />
        <rect x={mao[0] - 178} y={mao[1] + 22} width={40} height={24} fill="#4aa3d8" transform={`rotate(14 ${mao[0] - 158} ${mao[1] + 34})`} /></g>;
    }
    case 'pov-pia': case 'pov-pia-canto': case 'pov-olha': {   // as duas mãos agarrando a borda do tampo
      const e = tela(cam, P(XR - 26, -86, -57)), d = tela(cam, P(XR + 26, -86, -57));
      return <g><BracoPOV de={[-60, H * 1.08]} cot={[W * 0.12, H * 0.92]} ate={[e[0] + tr(1), e[1] + tr(2)]} w={78} /><BracoPOV de={[W + 60, H * 1.08]} cot={[W * 0.88, H * 0.92]} ate={[d[0] + tr(3), d[1] + tr(4)]} w={78} /></g>;
    }
    case 'pov-olhos-fechando': {   // pálpebras fechando
      const k = rampa(t, L.fechei + 0.15, 0.55);
      return <g style={{ filter: 'blur(14px)' }}><rect x={-50} y={-50} width={W + 100} height={50 + (H / 2 + 40) * k} fill="#000" /><rect x={-50} y={H - (H / 2 + 40) * k} width={W + 100} height={H} fill="#000" /></g>;
    }
    case 'pov-lencol': {   // segura o lençol pelas pontas de cima e solta
      const k = rampa(t, L.cobri + 0.05, 0.3) * (1 - rampa(t, L.cobri + 1.2, 0.4));
      const e = tela(cam, P(-301, -209, 290)), d = tela(cam, P(-171, -209, 290));
      const baixo = (1 - k) * 600;
      return k > 0.01 ? <g><BracoPOV de={[-40, H * 1.1]} cot={[W * 0.08, H * 0.6 + baixo]} ate={[e[0], e[1] + baixo]} w={74} /><BracoPOV de={[W + 40, H * 1.1]} cot={[W * 0.92, H * 0.6 + baixo]} ate={[d[0], d[1] + baixo]} w={74} /></g> : null;
    }
    case 'pov-retrato': {   // a mão dele vira o porta-retrato
      const k = rampa(t, L.virei + 0.05, 0.3) * (1 - rampa(t, L.virei + 0.75, 0.35));
      const alvo = tela(cam, P(115, -48 - 24 * Math.cos(rampa(t, L.virei + 0.35, 0.22) * Math.PI / 2), 270));
      return k > 0.01 ? <BracoPOV de={[W * 1.1, H * 1.05]} cot={[W * 0.85, H * 0.75 + (1 - k) * 500]} ate={[alvo[0] + 30, alvo[1] + (1 - k) * 700]} w={90} /> : null;
    }
    case 'pov-cortina': {   // puxa as duas cortinas para o meio
      const c = rampa(t, L.cortina + 0.35, 0.7), larg = 32 + 34 * c;
      const k = rampa(t, L.cortina + 0.1, 0.25) * (1 - rampa(t, L.cortina + 1.25, 0.35));
      const e = tela(cam, P(165 - 14 + larg, -160, 296.7)), d = tela(cam, P(295 + 14 - larg, -160, 296.7));
      const b = (1 - k) * 700;
      return k > 0.01 ? <g><BracoPOV de={[-40, H * 1.1]} cot={[W * 0.15, H * 0.72 + b]} ate={[e[0] - 10, e[1] + b]} w={74} /><BracoPOV de={[W + 40, H * 1.1]} cot={[W * 0.85, H * 0.72 + b]} ate={[d[0] + 10, d[1] + b]} w={74} /></g> : null;
    }
    case 'pov-joelhos': {   // sentado: joelhos e mãos em cima deles
      const e = tela(cam, P(XS - 13, -50, ZS + 42)), d = tela(cam, P(XS + 13, -50, ZS + 42));
      const r = Math.sin(t * 2.4) * 6;
      return <g>
        <path d={`M${-80} ${H + 60} L${e[0]} ${e[1] + r}`} stroke="#000" strokeWidth={120} strokeLinecap="round" />
        <path d={`M${W + 80} ${H + 60} L${d[0]} ${d[1] + r}`} stroke="#000" strokeWidth={120} strokeLinecap="round" />
        <BracoPOV de={[-60, H * 0.86]} ate={[e[0] + 10, e[1] + 40 + r]} w={64} /><BracoPOV de={[W + 60, H * 0.86]} ate={[d[0] - 10, d[1] + 40 + r]} w={64} />
      </g>;
    }
  }
  return null;
};

const FotoDele: React.FC<{ cam: Cam }> = ({ cam }) => {
  const a = proj(cam, P(107, -70, 269.6)), b = proj(cam, P(123, -51, 269.6));
  const w = b.x - a.x, h = b.y - a.y;
  if (w < 4) return null;
  return (
    <g>
      <rect x={a.x} y={a.y} width={w} height={h} fill="#8f8a7c" />
      <line x1={a.x + w * 0.5} y1={a.y + h * 0.5} x2={a.x + w * 0.5} y2={a.y + h} stroke="#111" strokeWidth={w * 0.04} />
      <line x1={a.x + w * 0.32} y1={a.y + h * 0.7} x2={a.x + w * 0.68} y2={a.y + h * 0.7} stroke="#111" strokeWidth={w * 0.04} />
      <image href={staticFile('rostos/10.png')} x={a.x + w * 0.22} y={a.y + h * 0.1} width={w * 0.56} height={w * 0.45} preserveAspectRatio="none" />
    </g>
  );
};

// ---------------- composição ----------------
export const Curto04: React.FC = () => {
  const f = useCurrentFrame();
  let t = f / FPS;
  if (t >= L.impacto && t < L.impacto + 0.1) t = L.impacto;   // congela 3 quadros no impacto
  const { p, fim } = planoEm(t);
  const u = clamp((t - p.t) / (fim - p.t));
  const v = p.de.map((d, i) => d + ((p.para[i] ?? d) - d) * u);
  const choque = 1.6 * pulsos(t, TOCS, 0.25) + 2.5 * pulsos(t, [L.impacto], 0.4);
  const cam: Cam = { x: v[0] + Math.sin(t * 83) * 1.2 * choque, y: v[1] + Math.cos(t * 71) * 1.0 * choque, z: v[2], yaw: v[3] ?? 0, pitch: v[4] ?? 0, focal: p.focal ?? 1000, horizonte: 0.5 * H, W, H };

  let cena: React.ReactNode;
  let filtro = '';
  if (p.cena === 'banho') {
    const { atores, reflexo, noVidro } = banhoAtores(cam, t, p.nome);
    const luz = 1 - 0.45 * pulsos(t, TOCS, 0.12) - (t > L.olha && t < L.fechei ? 0.15 : 0);
    cena = <Banheiro cam={cam} t={t} luz={luz} atores={atores} reflexo={reflexo} noVidro={noVidro} tremorVidro={pulsos(t, TOCS, 0.3)} vidroBranco={pulsos(t, TOCS, 0.18)} />;
    if (p.nome.startsWith('frente') || p.nome.startsWith('reacao')) filtro = 'saturate(0.75) hue-rotate(-8deg)';
  } else if (p.cena === 'chao') {
    const { atores, reflexo } = chaoAtores(cam, t);
    const pisca = Math.sin(t * 17) > 0.75 ? 0.55 : 1;
    cena = <Banheiro cam={cam} t={t} luz={0.75 * pisca} atores={atores} reflexo={reflexo} />;
    filtro = 'grayscale(0.85) contrast(1.15) brightness(0.9) sepia(0.15)';
  } else {
    const { atores, refl } = salaAtores(cam, t, p.nome);
    cena = <Sala cam={cam} t={t} cortina={rampa(t, L.cortina + 0.35, 0.7)} lencol={rampa(t, L.cobri + 0.35, 0.65)} retrato={rampa(t, L.virei + 0.35, 0.22)} atores={atores} reflexoTV={refl} fotoRetrato={<FotoDele cam={cam} />} brilhoTela={t > L.de_pe ? 1.25 : 1} />;
  }

  // legenda (até 3 palavras), palavras de perigo em vermelho
  const leg = DADOS.legendas.find((l) => t >= l.t - 0.05 && t < l.ate + 0.12);
  const perigo = /reflexo|espelho|olhos|vidro|dentro|trocou|apaguei|pé|TOC|sai/i;
  const aberracao = 2 * pulsos(t, [L.impacto], 0.5) + 0.7 * pulsos(t, TOCS, 0.2);
  const flash = pulsos(t, [L.impacto], 0.25);
  const preto = t > L.impacto + 0.32;
  const abre = clamp(t / 0.25);
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      {!preto && (
        <AbsoluteFill style={{ opacity: abre, filter: `${filtro}${aberracao > 0.05 ? ` drop-shadow(${6 * aberracao}px 0 0 rgba(255,30,40,0.55)) drop-shadow(${-6 * aberracao}px 0 0 rgba(40,220,255,0.45))` : ''}` || undefined }}>
          {cena}
          <svg width={W} height={H} style={{ position: 'absolute' }}>{povOverlay(cam, t, p.nome)}</svg>
          <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 48%, rgba(0,0,0,0) 40%, rgba(2,3,6,0.8) 100%)' }} />
          <Grao />
          {flash > 0 && <AbsoluteFill style={{ background: '#fff', opacity: 0.7 * flash }} />}
        </AbsoluteFill>
      )}
      {leg && !preto && (
        <AbsoluteFill style={{ justifyContent: 'flex-start', alignItems: 'center', paddingTop: H * 0.7 }}>
          <div style={{ fontFamily: 'Inter, Arial, sans-serif', fontWeight: 900, fontSize: leg.texto === 'TOC.' ? 120 : 76, lineHeight: 1.05, textAlign: 'center', maxWidth: W * 0.86, color: '#f2efe8', WebkitTextStroke: '10px #000', paintOrder: 'stroke fill', letterSpacing: -1 }}>
            {leg.texto.split(' ').map((w, i) => <span key={i} style={{ color: perigo.test(w) ? '#ff3346' : undefined }}>{w}{' '}</span>)}
          </div>
        </AbsoluteFill>
      )}
      <Audio src={staticFile('episodios/CURTO-04/mix.wav')} />
    </AbsoluteFill>
  );
};
