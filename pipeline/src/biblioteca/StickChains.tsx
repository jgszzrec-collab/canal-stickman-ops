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
  perna: 0.82 * D, pernaTopo: 0.065 * D, pe: 0.065 * D, peLen: 0.14 * D, quadrilX: 0.01 * D,
  braco: 0.3 * D, antebraco: 0.27 * D, bracoGrossura: 0.065 * D, ombroDesce: 0.14 * D, ombroX: 0,
};

// Poses-desenho de frente (graus: 0 = para baixo, positivo = para a direita da tela).
// bE = braço da esquerda da tela, bD = da direita. [braço, antebraço relativo].
type PoseC = { frente?: 'bE' | 'bD'; lb?: number; la?: number; bE: [number, number]; bD: [number, number]; pE: number; pD: number; tronco: number; cabeca: number };
const ABAIXO: PoseC = { bE: [-17, 0], bD: [17, 0], pE: -6, pD: 6, tronco: 0, cabeca: 0 };
export const POSES_CHAINS: Partial<Record<Pose, PoseC[]>> = {
  parado: [ABAIXO],
  // T: braços esticados quase na horizontal
  abertos: [{ bE: [-84, 0], bD: [84, 0], pE: -4, pD: 4, tronco: 0, cabeca: 0 }],
  // braços cruzados no peito
  cobrindo: [{ bE: [-75, 128], bD: [75, -128], pE: -4, pD: 4, tronco: 0, cabeca: 0 }],
  // "sei lá": braços baixos abertos, antebraços pra cima
  ombros: [{ bE: [-50, -78], bD: [50, 78], pE: -4, pD: 4, tronco: 0, cabeca: 8 }],
  apontando: [{ frente: 'bD', bE: [-14, 0], bD: [88, 0], pE: -4, pD: 4, tronco: -2, cabeca: -4 }],
  // mão no queixo (pensando / deboche)
  falando: [{ frente: 'bD', bE: [-14, 0], bD: [30, 150], pE: -4, pD: 4, tronco: 0, cabeca: 6 }],
  // aceno: 2 desenhos alternando
  acenando: [
    { frente: 'bD', bE: [-14, 0], bD: [100, 45], pE: -4, pD: 4, tronco: -2, cabeca: -6 },
    { frente: 'bD', bE: [-14, 0], bD: [100, 75], pE: -4, pD: 4, tronco: -2, cabeca: -6 },
  ],
  // comemorar: braços pra cima abertos, 2 desenhos alternando
  comemorando: [
    { bE: [-115, -30], bD: [115, 30], pE: -8, pD: 8, tronco: 0, cabeca: -4 },
    { bE: [-100, -50], bD: [100, 50], pE: -4, pD: 4, tronco: 0, cabeca: 4 },
  ],
  // mãos na cintura (quadro medido): braço na horizontal, antebraço caindo
  agachado: [{ lb: 0.85, bE: [-90, 86], bD: [90, -86], pE: -4, pD: 4, tronco: 0, cabeca: 0 }],
  // braços baixos abertos pra frente
  encolhido: [{ lb: 1.4, la: 0.75, bE: [-50, -40], bD: [50, 40], pE: -4, pD: 4, tronco: 0, cabeca: 0 }],
  susto: [{ bE: [-130, -20], bD: [130, 20], pE: -10, pD: 10, tronco: 0, cabeca: 0 }],
};
const QUADROS_ALTERNA: Partial<Record<Pose, number>> = { acenando: 5, comemorando: 6, andando: 3, correndo: 2 };

// Ângulos do quadro: troca seca de desenho + deslize leve durante a pose segurada
export const angulosChains = (pose: Pose, t: number, tInicioPose: number, nPose: number): Angulos => {
  const quadro = Math.floor((t - tInicioPose) * 30);
  let base: PoseC;
  if (pose === 'andando' || pose === 'correndo') {
    const passo = Math.floor(quadro / (QUADROS_ALTERNA[pose] ?? 3)) % 2;
    const abre = pose === 'correndo' ? 22 : 13;
    base = { ...ABAIXO, bE: passo ? [-20, 0] : [-8, 0], bD: passo ? [8, 0] : [20, 0], pE: passo ? -abre : -2, pD: passo ? abre : 2 };
  } else {
    const lista = POSES_CHAINS[pose] ?? POSES_CHAINS.parado!;
    base = lista[Math.floor(quadro / (QUADROS_ALTERNA[pose] ?? 1000)) % lista.length];
  }
  // deslize durante a pose: gira devagar (até ~3°), sentido alterna a cada pose
  const sentido = nPose % 2 ? 1 : -1;
  const d = sentido * Math.min(3, (t - tInicioPose) * 2.5);
  return {
    tronco: base.tronco + d * 0.4,
    cabeca: base.cabeca + d * 0.8,
    bE: [base.bE[0] + d, base.bE[1]],
    bD: [base.bD[0] + d, base.bD[1]],
    pE: [base.pE, 0],
    pD: [base.pD, 0],
    lb: base.lb ?? 1,
    la: base.la ?? 1,
    frente: base.frente,
  } as Angulos;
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

type Props = {
  x: number; y?: number; escala?: number; largura: number; altura: number;
  angulos: Angulos; rosto?: string; olhar?: 1 | -1; dy?: number; opacidade?: number; squash?: number; cor?: string;
};

export const StickChains: React.FC<Props> = ({ x, y = 0.86, escala = 1, largura, altura, angulos: a, rosto, olhar = 1, dy = 0, opacidade = 1, squash = 0, cor = '#000000' }) => {
  const s = (altura / 1080) * escala;

  // pernas: do quadril (0,0) até o pé, alargando
  const perna = (hx: number, ang: number) => {
    const q = { x: hx, y: 0 };
    const v = vec(ang, P.perna);
    return { q, pe: { x: q.x + v.x, y: q.y + v.y } };
  };
  const pE = perna(-P.quadrilX, a.pE[0]), pD = perna(P.quadrilX, a.pD[0]);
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
    return { o, cot, mao, levantado: frenteDe === nome, frente: mao.y < ombro.y + 0.08 * D && Math.abs(mao.x) < 0.25 * D };
  };
  const bE = braco(a.bE, 'bE'), bD = braco(a.bD, 'bD');

  // cabeça encostada no topo do tronco (sem pescoço)
  const R = D / 2;

  const w = P.bracoGrossura;
  const desenhaBraco = (b: { o: Pt; cot: Pt; mao: Pt }, i: number) => (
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
            <Capsula a={p.q} b={p.pe} wa={P.pernaTopo} wb={P.pe} cor={cor} />
            <Capsula a={p.pe} b={{ x: p.pe.x + (i === 0 ? -1 : 1) * P.peLen, y: p.pe.y }} wa={P.pe} wb={P.pe} cor={cor} />
          </g>
        ))}
        <Capsula a={{ x: 0, y: -P.troncoLarg * 0.3 }} b={topo} wa={P.troncoLarg} wb={P.troncoLarg} cor={cor} />
        {/* demais braços: atrás da cabeça (a cabeça cobre pescoço e ombro) */}
        {[bE, bD].filter((b) => !b.levantado).map(desenhaBraco)}
        {/* cabeça presa no topo do tronco: gira em volta do pescoço e o queixo entra um pouco no tronco */}
        <g transform={`rotate(${a.cabeca} ${topo.x} ${topo.y}) translate(${topo.x} ${topo.y}) rotate(${-a.tronco})`}>
          {rosto && ROSTOS[rosto] ? (() => {
            const lw = D * 1.06, lh = lw * (ROSTOS[rosto].aspecto ?? 0.8);
            return <image href={staticFile(`rostos/${ROSTOS[rosto].arquivo}`)} x={-lw / 2} y={-lh + 0.07 * D} width={lw} height={lh} preserveAspectRatio="none" />;
          })() : (
            <circle cx={0} cy={-R + 0.03 * D} r={R} fill="#fff" stroke={cor} strokeWidth={0.012 * D} />
          )}
        </g>
        {/* braço que acena ou aponta: na frente do rosto */}
        {[bE, bD].filter((b) => b.levantado).map(desenhaBraco)}
      </g>
    </g>
  );
};
