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
  const el = (
    <g clipPath={clip ? `url(#${clip})` : undefined}>
      {corte}
      {f.deitado ? (
        <g transform={`rotate(${90 * f.deitado} ${pe.x} ${pe.y})`}>{corpo}</g>
      ) : (<>{f.y0 === undefined && sombra}{bracos}{corpo}</>)}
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
type Plano = { t: number; cena: 'banho' | 'banhoPOV' | 'chao' | 'sala'; de: number[]; para: number[]; focal?: number; nome: string };
// [x, y, z, yaw, pitch]
const PL: Plano[] = [
  { t: 0, cena: 'banho', nome: 'costas-largo', de: [62, -160, -292, 0, 0.03], para: [52, -158, -262, 0, 0.03], focal: 900 },
  { t: L.parou - 0.25, cena: 'banho', nome: 'ombro-espelho', de: [48, -156, -215, -0.05, 0.02], para: [44, -156, -200, -0.05, 0.02], focal: 950 },
  { t: L.avo, cena: 'banhoPOV', nome: 'pov-do-espelho', de: [8, -148, -6, Math.PI, 0.02], para: [6, -150, -14, Math.PI, 0.02], focal: 700 },
  { t: L.olhos_dele, cena: 'banho', nome: 'rosto-reflexo', de: [46, -152, -150, -0.12, 0.0], para: [40, -151, -120, -0.12, 0.0], focal: 1000 },
  { t: L.sai, cena: 'banho', nome: 'olhos-reflexo', de: [30, -150, -80, -0.1, 0.0], para: [26, -150, -62, -0.1, 0.0], focal: 1000 },
  { t: L.baixei, cena: 'banho', nome: 'costas-medio', de: [58, -158, -250, 0, 0.03], para: [55, -157, -238, 0, 0.03], focal: 900 },
  { t: L.pia, cena: 'banho', nome: 'pia-de-cima', de: [-6, -158, -100, 0, 0.95], para: [-6, -152, -96, 0, 0.98], focal: 900 },
  { t: L.canto, cena: 'banho', nome: 'pia-canto-do-olho', de: [-6, -150, -96, 0, 0.62], para: [-6, -150, -96, 0, 0.58], focal: 900 },
  { t: L.por_dentro, cena: 'banho', nome: 'costas-mao-no-vidro', de: [55, -158, -232, 0, 0.03], para: [53, -158, -226, 0, 0.03], focal: 900 },
  { t: TOCS[0] - 0.08, cena: 'banho', nome: 'tocs', de: [-28, -146, -78, 0.04, -0.02], para: [-28, -146, -74, 0.04, -0.02], focal: 950 },
  { t: L.entao, cena: 'banho', nome: 'costas-largo-2', de: [62, -160, -280, 0, 0.03], para: [56, -159, -262, 0, 0.03], focal: 900 },
  { t: L.me_ajuda, cena: 'banho', nome: 'reflexo-pede', de: [36, -150, -130, -0.12, 0.0], para: [30, -150, -96, -0.12, 0.0], focal: 1000 },
  { t: L.ontem, cena: 'chao', nome: 'flashback-chao', de: [-60, -26, -298, 0.12, -0.05], para: [-56, -26, -288, 0.12, -0.05], focal: 850 },
  { t: L.acordei, cena: 'chao', nome: 'flashback-acorda', de: [-5, -185, -270, 0, 0.7], para: [-5, -180, -262, 0, 0.74], focal: 800 },
  { t: L.olha, cena: 'banho', nome: 'olha-pra-mim', de: [52, -156, -205, -0.03, 0.02], para: [48, -156, -185, -0.03, 0.02], focal: 950 },
  { t: L.fechei, cena: 'banho', nome: 'sai-de-costas', de: [75, -160, -296, -0.12, 0.03], para: [75, -160, -298, -0.12, 0.03], focal: 760 },
  { t: L.sala, cena: 'sala', nome: 'lencol', de: [-120, -150, 40, -0.3, 0.02], para: [-126, -150, 62, -0.3, 0.02], focal: 950 },
  { t: L.virei, cena: 'sala', nome: 'retrato', de: [115, -64, 212, 0, 0.05], para: [115, -63, 222, 0, 0.05], focal: 1000 },
  { t: L.cortina, cena: 'sala', nome: 'cortina', de: [150, -150, 60, 0.18, 0.02], para: [156, -150, 80, 0.18, 0.02], focal: 950 },
  { t: L.sentei, cena: 'sala', nome: 'sofa-largo', de: [-20, -168, -360, 0, 0.06], para: [-20, -166, -330, 0, 0.06], focal: 900 },
  { t: L.frente, cena: 'sala', nome: 'empurra-tv', de: [-70, -150, -230, 0.07, 0.03], para: [-62, -146, -170, 0.07, 0.03], focal: 900 },
  { t: L.tela, cena: 'sala', nome: 'tela-perto', de: [20, -120, 110, 0, 0.0], para: [20, -120, 140, 0, 0.0], focal: 1000 },
  { t: L.de_pe, cena: 'sala', nome: 'ombro-tv', de: [-30, -138, -215, 0, 0.0], para: [-28, -138, -195, 0, 0.0], focal: 1900 },
  { t: L.olhando, cena: 'sala', nome: 'olhos-tv', de: [40, -140, 170, 0, 0], para: [40, -140, 250, 0, 0], focal: 1400 },
];
export const PLANOS_CURTO04 = PL.map((p) => ({ t: p.t, nome: p.nome }));
const FIM = L.fim;
const planoEm = (t: number) => { let i = 0; for (let k = 0; k < PL.length; k++) if (t >= PL[k].t) i = k; return { p: PL[i], fim: i + 1 < PL.length ? PL[i + 1].t : FIM }; };

// ---------------- personagens no banheiro ----------------
const ZR = -95, XR = -12;          // onde ele está (de frente para o espelho)
const banhoAtores = (cam: Cam, t: number, plano: string) => {
  const atores: Ator3D[] = [], reflexo: Ator3D[] = [];
  let noVidro: React.ReactNode = null;
  // --- ele (mundo real) ---
  const parouEle = L.avo + 1.2;     // ele também para de escovar, devagar, quando percebe
  let poseEle: Pz = t < parouEle ? escovando(t) : mistura(ESCOVA_PARADA, BASE, rampa(t, L.olhos_dele + 0.3, 0.6));
  let zEle = ZR, cb = rampa(t, L.baixei + 0.15, 0.55);
  const medo = t > L.canto ? 1 : t > L.avo ? 0.4 : 0;
  if (t >= L.fechei + 0.3) {                         // sai de costas tateando a parede
    const u = clamp((t - L.fechei - 0.3) / (L.sala - L.fechei - 0.4));
    zEle = ZR - 150 * sm(u);
    poseEle = mistura(BASE, TATEANDO, rampa(t, L.fechei + 0.3, 0.4));
    const passo = Math.sin(u * Math.PI * 7);
    poseEle = { ...poseEle, pE: [-5 + 10 * passo, 1 + 12 * Math.max(0, passo)], pD: [5 - 10 * passo, -1 - 12 * Math.max(0, -passo)] };
  }
  const angEle = viva(poseEle, t, medo);
  if (plano.startsWith('pia')) { /* ponto de vista dele: ele não aparece */ }
  else if (plano !== 'pov-do-espelho') atores.push(figura(cam, { id: 'ele', x: XR - (t >= L.fechei + 0.3 ? 38 * rampa(t, L.fechei + 0.3, 2) : 0), z: zEle, ang: angEle, costas: true, escova: t < L.olhos_dele + 0.6, cabecaBaixa: cb }));
  else atores.push(figura(cam, { id: 'ele', x: XR, z: ZR, ang: angEle, rosto: t < L.avo + 1.6 ? 'r09-inexpressivo' : 'r07-tenso', escova: true }));

  // --- o reflexo (mundo espelhado, z positivo) ---
  // até "parou de escovar" copia; depois para com a escova na boca e fica encarando
  let zRef = -ZR, rosto = 'r09-inexpressivo';
  let poseRef: Pz = t < L.parou + 0.15 ? escovando(t) : ESCOVA_PARADA;
  if (t > L.olhos_dele + 0.4) poseRef = mistura(ESCOVA_PARADA, BASE, rampa(t, L.olhos_dele + 0.4, 0.9));
  if (t > L.sai + 0.35) rosto = 'r11-sinistro';
  let semBraco: 'bE' | 'bD' | undefined, bracoAte: V3[] | undefined;
  // mão no vidro por dentro: aproxima do vidro e encosta a mão esquerda
  const palma = P(XR - 26, -150, 0.5);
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
  if (t > L.entao + 0.6) { rosto = 'r08-triste'; }
  if (t > L.me_ajuda) {                                    // as duas mãos no vidro, implorando
    bracoAte = [P(palma.x, palma.y, palma.z), P(XR + 2, -152, 0.5)];
    semBraco = undefined;
    noVidro = <>{noVidro}<MaoVidro cam={cam} x={XR + 2} y={-152} op={1} /></>;
  }
  if (t > L.eu_sou) rosto = 'r02-abatido';
  if (t > L.olha) { zRef = 38 - 18 * rampa(t, L.olha, 1.0); rosto = 'r08-triste'; }
  // flash de 3 quadros: o rosto de verdade
  if (t > L.so_uma + 0.38 && t < L.so_uma + 0.48) rosto = 'r04-sombrio';
  if (t > L.fechei + 0.3) rosto = 'r09-inexpressivo';     // ele sai; o reflexo NÃO vai junto
  const poseR = bracoAte && bracoAte.length === 2 ? { ...poseRef, bE: [-17, 6] as [number, number], bD: [17, -6] as [number, number], frente: undefined } : poseRef;
  const angRef = viva(poseR, t + 0.35, 0);
  reflexo.push(figura(cam, { id: 'ref', x: XR, z: zRef, ang: angRef, rosto, escova: t < L.olhos_dele + 1.3, semBraco: bracoAte && bracoAte.length === 2 ? undefined : semBraco, bracoAte }));
  return { atores, reflexo, noVidro };
};

// flashback: ele caído no chão do banheiro; no espelho, alguém de pé
const chaoAtores = (cam: Cam, t: number) => {
  const acorda = rampa(t, L.acordei + 0.2, 0.5);
  const ele = figura(cam, { id: 'caido', x: -105, z: -85, ang: viva(mistura(BASE, ENCOLHIDO, acorda * 0.5), t, acorda), rosto: acorda > 0.3 ? 'r01-chocado' : 'r09-inexpressivo', deitado: 1 - 0.12 * acorda });
  const dePe = figura(cam, { id: 'quem', x: -10, z: 70, ang: viva(BASE, t), rosto: 'r09-inexpressivo' });
  return { atores: [ele], reflexo: [dePe] };
};

// ---------------- sala ----------------
const ZS = 0, XS = 40;   // ele sentado no sofá (centro)
const salaAtores = (cam: Cam, t: number, plano: string) => {
  const atores: Ator3D[] = [], refl: Ator3D[] = [];
  if (plano === 'lencol') {
    const k = rampa(t, L.cobri + 0.1, 0.4) * (1 - rampa(t, L.cobri + 1.1, 0.4));
    atores.push(figura(cam, { id: 'lencol', x: -190, z: 228, ang: viva(mistura(BASE, BRACOS_ALTO, k), t, 0.6), costas: true }));
  } else if (plano === 'cortina') {
    const k = rampa(t, L.cortina + 0.1, 0.3) * (1 - rampa(t, L.cortina + 1.0, 0.4));
    atores.push(figura(cam, { id: 'cortina', x: 232, z: 240, ang: viva(mistura(BASE, BRACOS_ALTO, k * 0.8), t, 0.6), costas: true }));
  } else if (plano !== 'retrato') {
    // sentado: corpo afundado no sofá; o encosto esconde o resto
    const desce = plano === 'sofa-largo' ? rampa(t, L.sentei + 0.05, 0.45) : 1;
    const y0 = -54 + 74 * desce;
    atores.push(figura(cam, { id: 'sentado', x: XS, z: ZS - 8, y0, ang: viva({ ...BASE, bE: [-28, 40], bD: [28, -40] }, t, t > L.de_pe ? 1 : 0.3), costas: true, corteY: -44 }));
    // reflexo na tela preta: sentado igual... até ficar de pé
    const levanta = rampa(t, L.de_pe + 0.35, 0.8);
    const zr = 2 * 291.5 - (ZS + 40 * levanta);
    const rosto = t > L.de_pe + 0.2 ? 'r04-sombrio' : 'r07-tenso';
    refl.push(figura(cam, { id: 'tv', x: XS, z: zr, y0: 20 * (1 - levanta), ang: viva(BASE, t + 0.3, 0), rosto, corteY: levanta > 0.98 ? undefined : -44 + 44 * levanta }));
  }
  return { atores, refl };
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
  if (p.cena === 'banho' || p.cena === 'banhoPOV') {
    const { atores, reflexo, noVidro } = banhoAtores(cam, t, p.nome);
    const luz = 1 - 0.45 * pulsos(t, TOCS, 0.12) - (t > L.olha && t < L.fechei ? 0.15 : 0);
    cena = <Banheiro cam={cam} t={t} luz={luz} atores={atores} reflexo={reflexo} noVidro={noVidro} tremorVidro={pulsos(t, TOCS, 0.3)} vidroBranco={pulsos(t, TOCS, 0.18)} />;
    if (p.cena === 'banhoPOV') filtro = 'saturate(0.7) hue-rotate(-8deg)';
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
