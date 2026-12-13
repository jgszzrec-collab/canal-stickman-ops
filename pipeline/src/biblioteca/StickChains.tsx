import React from 'react';
import { staticFile } from 'remotion';
import banco from './rostos.json';
import type { Angulos, Pose } from './Stickman';

// ---------------------------------------------------------------------------
// Corpo "estilo chains" (v2, medido a 30 fps nos vídeos de referência).
// Construção: cabeça círculo (D); tronco = barra preta reta e comprida, largura
// constante, presa direto embaixo da cabeça; braços = barras grossas com ponta
// redonda saindo logo abaixo do queixo; pernas curtas, juntas, que alargam até
// pés redondos. Tudo preto chapado, sem contorno, sem mão.
// Animação: poses-desenho TROCADAS NA HORA (sem intermediários), seguradas de
// 8 a 20 quadros, com um leve "deslize" durante a pose; caminhada = corpo
// desliza enquanto as pernas alternam 2 desenhos a cada 3 quadros.
// Detalhes em agents/engenharia-reversa-estilo.md.
// ---------------------------------------------------------------------------

const ROSTOS = (banco as { rostos: Record<string, { arquivo: string; aspecto?: number }> }).rostos;

const D = 150; // diâmetro da cabeça
// Medidas tiradas pixel a pixel de quadros 720p (D = 257 px no quadro medido)
// Traço fino, como no GIF de referência (troll-dancing): linhas ≈ 0,065 D, pernas longas, pé = tracinho pra fora
const P = {
  tronco: 0.68 * D, troncoLarg: 0.075 * D,
  coxa: 0.42 * D, canela: 0.42 * D, pernaTopo: 0.065 * D, pe: 0.065 * D, peLen: 0.14 * D, quadrilX: 0.01 * D,
  braco: 0.3 * D, antebraco: 0.27 * D, bracoGrossura: 0.065 * D, ombroDesce: 0.11 * D, ombroX: 0,
};

// Poses-chave de frente (graus: 0 = para baixo, positivo = para a direita da tela).
// bE = braço da esquerda da tela, bD = da direita: [braço, antebraço relativo].
// pE/pD = [coxa, canela relativa]: o joelho dobra pra fora quando a canela volta.
type PoseC = { frente?: 'bE' | 'bD'; lb?: number; la?: number; bE: [number, number]; bD: [number, number]; pE: [number, number]; pD: [number, number]; tronco: number; cabeca: number };
const PE: [number, number] = [-5, 1], PD: [number, number] = [5, -1];
const ABAIXO: PoseC = { bE: [-17, 6], bD: [17, -6], pE: PE, pD: PD, tronco: 0, cabeca: 0 };
export const POSES_CHAINS: Partial<Record<Pose, PoseC[]>> = {
  parado: [ABAIXO],
  abertos: [{ bE: [-84, -4], bD: [84, 4], pE: [-7, 2], pD: [7, -2], tronco: 0, cabeca: -3 }],
  cobrindo: [{ bE: [-75, 128], bD: [75, -128], pE: PE, pD: PD, tronco: 0, cabeca: 4 }],
  ombros: [{ bE: [-50, -78], bD: [50, 78], pE: [-9, 8], pD: [5, -1], tronco: 3, cabeca: 10 }],
  apontando: [{ frente: 'bD', bE: [-14, 8], bD: [88, -4], pE: [-10, 4], pD: [6, -1], tronco: -4, cabeca: -5 }],
  falando: [{ frente: 'bD', bE: [-14, 6], bD: [30, 150], pE: [-5, 1], pD: [10, -12], tronco: 2, cabeca: 7 }],
  // aceno: o antebraço oscila entre as duas chaves (movimento contínuo)
  acenando: [
    { frente: 'bD', bE: [-14, 6], bD: [100, 40], pE: [-6, 1], pD: [6, -1], tronco: -3, cabeca: -7 },
    { frente: 'bD', bE: [-14, 6], bD: [100, 80], pE: [-6, 1], pD: [6, -1], tronco: -3, cabeca: -4 },
  ],
  comemorando: [
    { bE: [-118, -30], bD: [118, 30], pE: [-10, 2], pD: [10, -2], tronco: 0, cabeca: -6 },
    { bE: [-98, -55], bD: [98, 55], pE: [-16, 26], pD: [16, -26], tronco: 0, cabeca: 6 },
  ],
  agachado: [{ lb: 0.85, bE: [-90, 86], bD: [90, -86], pE: [-14, 18], pD: [14, -18], tronco: 0, cabeca: 0 }],
  encolhido: [{ lb: 1.4, la: 0.75, bE: [-50, -40], bD: [50, 40], pE: [-22, 38], pD: [22, -38], tronco: 0, cabeca: 0 }],
  susto: [{ bE: [-130, -20], bD: [130, 20], pE: [-12, 4], pD: [12, -4], tronco: -4, cabeca: -6 }],
};
const OSCILA: Partial<Record<Pose, number>> = { acenando: 2.6, comemorando: 2.2 }; // Hz entre as 2 chaves

type V = number[]; // vetor: tronco, cabeca, bE0, bE1, bD0, bD1, pE0, pE1, pD0, pD1, lb, la
const vet = (p: PoseC): V => [p.tronco, p.cabeca, ...p.bE, ...p.bD, ...p.pE, ...p.pD, p.lb ?? 1, p.la ?? 1];
const lerp = (a: V, b: V, k: number) => a.map((x, i) => x + (b[i] - x) * k);
const sm = (u: number) => { const x = Math.min(1, Math.max(0, u)); return x * x * (3 - 2 * x); };
const back = (u: number) => { const x = Math.min(1, Math.max(0, u)); const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };

// Pose viva num instante: chaves oscilando + respiração + troca de peso com joelho
const poseViva = (pose: Pose, t: number, t0: number, fase: number): { v: V; lateral: boolean; frente?: 'bE' | 'bD' } => {
  if (pose === 'andando' || pose === 'correndo') {
    // caminhada de perfil: coxa balança, joelho dobra quando a perna vem pra frente, braços ao contrário
    const corre = pose === 'correndo';
    const amp = corre ? 38 : 26, joelho = corre ? 95 : 55;
    const perna = (ph: number): [number, number] => {
      const coxa = amp * Math.sin(ph);
      const dobra = joelho * Math.max(0, Math.cos(ph)) * (0.35 + 0.65 * Math.max(0, Math.sin(ph + 0.9)));
      return [coxa, -dobra - 4];
    };
    const braco = (ph: number): [number, number] => [-(corre ? 40 : 24) * Math.sin(ph), (corre ? 70 : 22) + 10 * Math.max(0, -Math.sin(ph))];
    const v = [corre ? 10 : 4 + 2 * Math.sin(2 * fase), 3 * Math.sin(2 * fase), ...braco(fase), ...braco(fase + Math.PI), ...perna(fase), ...perna(fase + Math.PI), 1, 1];
    return { v, lateral: true };
  }
  const lista = POSES_CHAINS[pose] ?? POSES_CHAINS.parado!;
  let v = vet(lista[0]);
  const hz = OSCILA[pose];
  if (hz && lista.length > 1) v = lerp(vet(lista[0]), vet(lista[1]), 0.5 - 0.5 * Math.cos(2 * Math.PI * hz * (t - t0)));
  // respiração e balanço contínuos (nunca congela)
  const r = Math.sin(2 * Math.PI * 0.45 * t), r2 = Math.sin(2 * Math.PI * 0.3 * t + 1.3);
  // troca de peso: a cada ~2,2 s um joelho relaxa e dobra, depois o outro
  const peso = Math.sin(2 * Math.PI * 0.23 * t);
  const out = [...v];
  out[0] += 1.2 * r2 + 1.5 * peso; out[1] += 2 * r2 - 1.5 * peso;
  out[2] += 2.5 * r; out[4] += 2.5 * r; out[3] += 3 * r; out[5] -= 3 * r;
  const jE = Math.max(0, peso) * 14, jD = Math.max(0, -peso) * 14; // joelho que relaxa
  out[6] -= jE * 0.5; out[7] += jE; out[8] += jD * 0.5; out[9] -= jD;
  return { v: out, lateral: false, frente: lista[0].frente };
};

// Ângulos do quadro: transição animada (antecipação, passada do ponto, braço e cabeça atrasando)
export const angulosChains = (p0: Pose, p1: Pose, t: number, t1: number, t0: number, fase: number): Angulos => {
  const DUR = 0.32;
  const b = poseViva(p1, t, t1, fase);
  let v = b.v, lateral = b.lateral;
  const u = (t - t1) / DUR;
  if (u < 1 && p0 !== p1) {
    const a = poseViva(p0, t, t0, fase);
    const kCorpo = sm(u), kBraco = back((t - t1 - 0.04) / DUR), kCab = back((t - t1 - 0.08) / DUR);
    const m = lerp(a.v, b.v, kCorpo);
    const mb = lerp(a.v, b.v, kBraco), mc = lerp(a.v, b.v, kCab);
    v = m.map((x, i) => (i >= 2 && i <= 5) || i >= 10 ? mb[i] : i === 1 ? mc[i] : x);
    // antecipação: os joelhos dobram e o corpo afunda no meio da troca
    const dip = Math.sin(Math.PI * Math.min(1, Math.max(0, u))) * 16;
    v[6] -= dip * 0.5; v[7] += dip; v[8] += dip * 0.5; v[9] -= dip;
    lateral = kCorpo > 0.5 ? b.lateral : a.lateral;
  }
  return { tronco: v[0], cabeca: v[1], bE: [v[2], v[3]], bD: [v[4], v[5]], pE: [v[6], v[7]], pD: [v[8], v[9]], lb: v[10], la: v[11], frente: b.frente, lateral } as Angulos;
};

type Pt = { x: number; y: number };
const vec = (ang: number, len: number): Pt => ({ x: Math.sin((ang * Math.PI) / 180) * len, y: Math.cos((ang * Math.PI) / 180) * len });

// cápsula afunilada de a (largura wa) até b (largura wb), pontas redondas
const Capsula: React.FC<{ a: Pt; b: Pt; wa: number; wb: number; cor: string }> = ({ a, b, wa, wb, cor }) => {
  const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L, ny = dx / L, ra = wa / 2, rb = wb / 2;
  const d = `M${a.x + nx * ra} ${a.y + ny * ra} L${b.x + nx * rb} ${b.y + ny * rb} L${b.x - nx * rb} ${b.y - ny * rb} L${a.x - nx * ra} ${a.y - ny * ra} Z`;
  return (
    <>
      <path d={d} fill={cor} />
      <circle cx={a.x} cy={a.y} r={ra} fill={cor} />
      <circle cx={b.x} cy={b.y} r={rb} fill={cor} />
    </>
  );
};

const Escova: React.FC<{ mao: Pt }> = ({ mao }) => (
  <g>
    <Capsula a={{ x: mao.x + 0.02 * D, y: mao.y + 0.04 * D }} b={{ x: mao.x - 0.3 * D, y: mao.y - 0.02 * D }} wa={0.045 * D} wb={0.04 * D} cor="#d8e6f2" />
    <rect x={mao.x - 0.34 * D} y={mao.y - 0.06 * D} width={0.09 * D} height={0.05 * D} fill="#4aa3d8" />
  </g>
);

type Props = {
  x: number; y?: number; escala?: number; largura: number; altura: number;
  angulos: Angulos; rosto?: string; olhar?: 1 | -1; dy?: number; opacidade?: number; squash?: number; cor?: string;
  escova?: boolean;     // escova de dentes na mão bD
  cabecaBaixa?: number; // 0..1 cabeça abaixada (útil de costas)
  costas?: boolean;     // visto de costas: nuca lisa, sem rosto
  semBraco?: 'bE' | 'bD'; // não desenha esse braço (o episódio desenha um braço próprio)
  rig?: RigFala;        // rosto animado (piscar + boca sincronizada), no lugar do PNG estático
};

// Rig de fala do protagonista (public/rig-fala, gerado por scripts/rig/gerar_rig_trollface.py a partir de rostos/09.png):
// base sem olhos/boca + olho-0..4 (0 aberto, 4 fechado) + boca-X/A..H (formas Preston Blair / Rhubarb).
export type BocaRig = 'X' | 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H';
export type RigFala = { olho: number; boca: BocaRig };
const RIG_ASPECTO = 393 / 498;

// posição local (antes da escala, com os pés em y = 0) das mãos: para efeitos presos na mão
export const maosChains = (a: Angulos) => {
  const vecL = (ang: number, len: number) => ({ x: Math.sin((ang * Math.PI) / 180) * len, y: Math.cos((ang * Math.PI) / 180) * len });
  const pe = (sup: number, inf: number) => vecL(sup, P.coxa).y + vecL(sup + inf, P.canela).y;
  const chao = Math.max(pe(a.pE[0], a.pE[1]), pe(a.pD[0], a.pD[1])) + P.pe / 2;
  const topo = vecL(180 + a.tronco, P.tronco);
  const ux = topo.x / P.tronco, uy = topo.y / P.tronco;
  const ombro = { x: topo.x - ux * P.ombroDesce, y: topo.y - uy * P.ombroDesce };
  const ext = a as Angulos & { lb?: number; la?: number };
  const m = ([sup, inf]: [number, number]) => { const c = vecL(sup, P.braco * (ext.lb ?? 1)), d = vecL(sup + inf, P.antebraco * (ext.la ?? 1)); return { x: ombro.x + c.x + d.x, y: ombro.y + c.y + d.y - chao }; };
  return { bE: m(a.bE), bD: m(a.bD), ombro: { x: ombro.x, y: ombro.y - chao }, cabeca: { x: topo.x, y: topo.y - chao - D / 2 } };
};

export const StickChains: React.FC<Props> = ({ x, y = 0.86, escala = 1, largura, altura, angulos: a, rosto, olhar = 1, dy = 0, opacidade = 1, squash = 0, cor = '#000000', escova, cabecaBaixa = 0, costas, semBraco, rig }) => {
  const s = (altura / 1080) * escala;

  // pernas: do quadril (0,0) até o pé, alargando
  const perna = (hx: number, [sup, inf]: [number, number]) => {
    const q = { x: hx, y: 0 };
    const j = vec(sup, P.coxa), c = vec(sup + inf, P.canela);
    const joelho = { x: q.x + j.x, y: q.y + j.y };
    return { q, joelho, pe: { x: joelho.x + c.x, y: joelho.y + c.y } };
  };
  const lateral = (a as Angulos & { lateral?: boolean }).lateral;
  const pE = perna(-P.quadrilX, a.pE), pD = perna(P.quadrilX, a.pD);
  const chao = Math.max(pE.pe.y, pD.pe.y) + P.pe / 2;

  // tronco reto do quadril até a base da cabeça
  const topo = vec(180 + a.tronco, P.tronco);
  const ux = topo.x / P.tronco, uy = topo.y / P.tronco;
  const ombro = { x: topo.x - ux * P.ombroDesce, y: topo.y - uy * P.ombroDesce };
  const frenteDe = (a as Angulos & { frente?: string }).frente;
  const braco = ([sup, inf]: [number, number], nome: 'bE' | 'bD') => {
    const c = vec(sup, P.braco * ((a as Angulos & { lb?: number }).lb ?? 1)), m = vec(sup + inf, P.antebraco * ((a as Angulos & { la?: number }).la ?? 1));
    const lado = sup < 0 ? -1 : 1;
    const o = { x: ombro.x + lado * P.ombroX, y: ombro.y };
    const cot = { x: o.x + c.x, y: o.y + c.y };
    const mao = { x: cot.x + m.x, y: cot.y + m.y };
    return { o, cot, mao, nome, levantado: frenteDe === nome, frente: mao.y < ombro.y + 0.08 * D && Math.abs(mao.x) < 0.25 * D };
  };
  const bE = braco(a.bE, 'bE'), bD = braco(a.bD, 'bD');

  // cabeça encostada no topo do tronco (sem pescoço)
  const R = D / 2;

  const w = P.bracoGrossura;
  const desenhaBraco = (b: { o: Pt; cot: Pt; mao: Pt; nome?: string }, i: number) => b.nome === semBraco ? null : (
    <g key={i}>
      <Capsula a={b.o} b={b.cot} wa={w} wb={w} cor={cor} />
      <Capsula a={b.cot} b={b.mao} wa={w} wb={w} cor={cor} />
    </g>
  );
  return (
    <g opacity={opacidade}>
      <g transform={`translate(${x * largura} ${y * altura + dy}) scale(${s * olhar * (1 + 0.1 * squash)} ${s * (1 - 0.15 * squash)}) translate(0 ${-chao})`}>
        {[pE, pD].map((p, i) => (
          <g key={i}>
            <Capsula a={p.q} b={p.joelho} wa={P.pernaTopo} wb={P.pernaTopo} cor={cor} />
            <Capsula a={p.joelho} b={p.pe} wa={P.pernaTopo} wb={P.pe} cor={cor} />
            <Capsula a={p.pe} b={{ x: p.pe.x + (lateral ? 1 : i === 0 ? -1 : 1) * P.peLen, y: p.pe.y }} wa={P.pe} wb={P.pe} cor={cor} />
          </g>
        ))}
        <Capsula a={{ x: 0, y: -P.troncoLarg * 0.3 }} b={topo} wa={P.troncoLarg} wb={P.troncoLarg} cor={cor} />
        {/* demais braços: atrás da cabeça (a cabeça cobre pescoço e ombro) */}
        {[bE, bD].filter((b) => !b.levantado).map(desenhaBraco)}
        {/* cabeça presa no topo do tronco: gira em volta do pescoço e o queixo entra um pouco no tronco */}
        {escova && !bD.levantado && <Escova mao={bD.mao} />}
        <g transform={`rotate(${a.cabeca} ${topo.x} ${topo.y}) translate(${topo.x} ${topo.y + cabecaBaixa * 0.2 * D}) rotate(${-a.tronco}) scale(1 ${1 - 0.08 * cabecaBaixa})`}>
          {costas ? (
            <g>
              <ellipse cx={0} cy={-R * 0.9 + 0.03 * D} rx={R * 0.98} ry={R * 0.86} fill="#ecebe6" stroke={cor} strokeWidth={0.035 * D} />
              <path d={`M${-R * 0.55} ${-R * 1.45} Q0 ${-R * 1.62} ${R * 0.55} ${-R * 1.45}`} stroke="#9a9890" strokeWidth={0.02 * D} fill="none" opacity={0.6} />
              <ellipse cx={-R * 0.25} cy={-R * 1.15} rx={R * 0.35} ry={R * 0.2} fill="#fff" opacity={0.35} />
            </g>
          ) : rig ? (() => {
            const lw = D * 1.06, lh = lw * RIG_ASPECTO, y0 = -lh + 0.1 * D;
            const olho = Math.max(0, Math.min(4, Math.round(rig.olho)));
            return (
              <g>
                <image href={staticFile('rig-fala/base.png')} x={-lw / 2} y={y0} width={lw} height={lh} preserveAspectRatio="none" />
                <image href={staticFile(`rig-fala/olho-${olho}.png`)} x={-lw / 2} y={y0} width={lw} height={lh} preserveAspectRatio="none" />
                <image href={staticFile(`rig-fala/boca-${rig.boca}.png`)} x={-lw / 2} y={y0} width={lw} height={lh} preserveAspectRatio="none" />
              </g>
            );
          })() : rosto && ROSTOS[rosto] ? (() => {
            const lw = D * 1.06, lh = lw * (ROSTOS[rosto].aspecto ?? 0.8);
            return <image href={staticFile(`rostos/${ROSTOS[rosto].arquivo}`)} x={-lw / 2} y={-lh + 0.1 * D} width={lw} height={lh} preserveAspectRatio="none" />;
          })() : (
            <circle cx={0} cy={-R + 0.03 * D} r={R} fill="#fff" stroke={cor} strokeWidth={0.012 * D} />
          )}
        </g>
        {/* braço que acena ou aponta: na frente do rosto */}
        {[bE, bD].filter((b) => b.levantado).map(desenhaBraco)}
        {escova && bD.levantado && <Escova mao={bD.mao} />}
      </g>
    </g>
  );
};
