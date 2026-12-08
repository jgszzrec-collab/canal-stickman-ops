import React from 'react';
import { staticFile, useCurrentFrame } from 'remotion';
import banco from './rostos.json';
import type { Angulos } from './Stickman';

// ---------------------------------------------------------------------------
// Corpo "estilo chains": silhueta preta CHEIA (sem contorno), membros grossos
// com pontas redondas, pernas que engrossam até o pé, cabeça = 50% da altura.
// Proporções medidas quadro a quadro nos vídeos de referência
// (ver agents/engenharia-reversa-estilo.md). Unidade base: D = diâmetro da cabeça.
// ---------------------------------------------------------------------------

const ROSTOS = (banco as { rostos: Record<string, { arquivo: string }> }).rostos;

const D = 150; // diâmetro da cabeça
const P = {
  tronco: 0.39 * D, ombroLarg: 0.37 * D, quadrilLarg: 0.3 * D,
  coxa: 0.29 * D, canela: 0.28 * D, pernaTopo: 0.125 * D, joelho: 0.15 * D, pe: 0.24 * D, quadrilX: 0.065 * D,
  braco: 0.2 * D, antebraco: 0.2 * D, bracoGrossura: 0.15 * D, ombroX: 0.11 * D, ombroDesce: 0.25 * D,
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

export const StickChains: React.FC<Props> = ({ x, y = 0.94, escala = 1, largura, altura, angulos: a, rosto, olhar = 1, dy = 0, opacidade = 1, squash = 0, cor = '#000000' }) => {
  const f = useCurrentFrame();
  const s = (altura / 1080) * escala;
  const respira = Math.sin(f / 18) * 1.2;

  // pernas
  const perna = (hx: number, [sup, inf]: [number, number]) => {
    const q = { x: hx, y: 0 };
    const j = vec(sup, P.coxa), p = vec(sup + inf, P.canela);
    const joelho = { x: q.x + j.x, y: q.y + j.y };
    return { q, joelho, pe: { x: joelho.x + p.x, y: joelho.y + p.y } };
  };
  const pE = perna(-P.quadrilX, a.pE), pD = perna(P.quadrilX, a.pD);
  const chao = Math.max(pE.pe.y, pD.pe.y) + P.pe / 2;

  // tronco (cápsula do quadril ao ombro)
  const topo = vec(180 + a.tronco, P.tronco);
  const ombro = { x: topo.x, y: topo.y + respira };
  const ux = topo.x / P.tronco, uy = topo.y / P.tronco; // direção do tronco
  const px = -uy, py = ux; // perpendicular
  const ombroPt = (lado: number) => ({
    x: ombro.x + px * lado * P.ombroX - ux * P.ombroDesce,
    y: ombro.y + py * lado * P.ombroX - uy * P.ombroDesce,
  });
  const braco = (o: Pt, [sup, inf]: [number, number]) => {
    // braço "de borracha": estica quando levanta (na referência o braço erguido mede ~0,5D, caído ~0,38D)
    const ergue = Math.min(1, Math.max(0, (Math.abs(sup) - 30) / 70));
    const c = vec(sup, P.braco * (1 + 1.3 * ergue)), m = vec(sup + inf, P.antebraco * (1 + 0.45 * ergue));
    const cot = { x: o.x + c.x, y: o.y + c.y };
    return { o, cot, mao: { x: cot.x + m.x, y: cot.y + m.y }, frente: Math.abs(sup) > 95 || cot.y + m.y < o.y - 0.3 * D };
  };
  const bE = braco(ombroPt(-1), a.bE), bD = braco(ombroPt(1), a.bD);

  // cabeça: o rosto encosta no topo do tronco (sem pescoço)
  const R = D / 2;
  const dir = vec(180 + a.tronco, R * 0.78);
  const cab = { x: ombro.x + dir.x, y: ombro.y + dir.y };

  const w = P.bracoGrossura;
  const desenhaBraco = (b: { o: Pt; cot: Pt; mao: Pt }, i: number) => (
    <g key={i}>
      <Capsula a={b.o} b={b.cot} wa={w} wb={w} cor={cor} />
      <Capsula a={b.cot} b={b.mao} wa={w} wb={w * 1.04} cor={cor} />
    </g>
  );
  return (
    <g opacity={opacidade}>
      <g transform={`translate(${x * largura} ${y * altura + dy}) scale(${s * olhar * (1 + 0.1 * squash)} ${s * (1 - 0.15 * squash)}) translate(0 ${-chao})`}>
        {/* pernas: engrossam do quadril até o pé redondo */}
        {[pE, pD].map((p, i) => (
          <g key={i}>
            <Capsula a={p.q} b={p.joelho} wa={P.pernaTopo} wb={P.joelho} cor={cor} />
            <Capsula a={p.joelho} b={p.pe} wa={P.joelho} wb={P.pe} cor={cor} />
          </g>
        ))}
        {/* tronco */}
        <Capsula a={{ x: 0, y: 0 }} b={ombro} wa={P.quadrilLarg} wb={P.ombroLarg} cor={cor} />
        {/* braços: tubo grosso, ponta redonda, sem mão. Braço erguido passa NA FRENTE da cabeça (senão some atrás dela) */}
        {[bE, bD].filter((b) => !b.frente).map(desenhaBraco)}
        <g transform={`rotate(${a.cabeca} ${cab.x} ${cab.y})`}>
          {rosto && ROSTOS[rosto] ? (
            <image href={staticFile(`rostos/${ROSTOS[rosto].arquivo}`)} x={cab.x - R * 1.42} y={cab.y - R * 1.38} width={R * 2.84} height={R * 2.84} preserveAspectRatio="xMidYMid meet" />
          ) : (
            <circle cx={cab.x} cy={cab.y} r={R} fill="#fff" stroke={cor} strokeWidth={0.02 * D} />
          )}
        </g>
        {[bE, bD].filter((b) => b.frente).map(desenhaBraco)}
      </g>
    </g>
  );
};
