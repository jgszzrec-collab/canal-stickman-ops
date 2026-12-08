import React from 'react';
import { useCurrentFrame, interpolate } from 'remotion';
import { cores } from './tema';

export type Pose = 'parado' | 'andando' | 'correndo' | 'encolhido' | 'apontando';
export type Expressao = 'neutro' | 'medo' | 'surpresa' | 'alivio';

type Props = {
  pose?: Pose;
  expressao?: Expressao;
  x: number; // 0..1 da largura
  y?: number; // 0..1 da altura (linha do chão)
  escala?: number;
  cor?: string;
  largura: number;
  altura: number;
};

// Ângulos em graus (0 = para baixo, positivo = para a frente/direita).
// Cada membro tem dois segmentos: [superior, inferior relativo ao superior].
type Angulos = { tronco: number; bE: [number, number]; bD: [number, number]; pE: [number, number]; pD: [number, number] };

const pose2angulos = (pose: Pose, f: number): Angulos => {
  const p = Math.sin(f / 4);
  const c = Math.sin(f / 2.5);
  switch (pose) {
    case 'andando':
      return { tronco: 3, bE: [25 * p, 15], bD: [-25 * p, 15], pE: [28 * p, -Math.max(0, 30 * p)], pD: [-28 * p, -Math.max(0, -30 * p)] };
    case 'correndo':
      return { tronco: 14, bE: [55 * c, 70], bD: [-55 * c, 70], pE: [50 * c, -Math.max(10, 70 * c)], pD: [-50 * c, -Math.max(10, -70 * c)] };
    case 'encolhido':
      return { tronco: 22, bE: [35, 110], bD: [20, 115], pE: [80, -120], pD: [65, -125] };
    case 'apontando':
      return { tronco: 0, bE: [12, 5], bD: [100, 0], pE: [8, 0], pD: [-8, 0] };
    default:
      return { tronco: 0, bE: [14, 6], bD: [-14, -6], pE: [7, 0], pD: [-7, 0] };
  }
};

const vec = (ang: number, len: number) => ({ x: Math.sin((ang * Math.PI) / 180) * len, y: Math.cos((ang * Math.PI) / 180) * len });

export const Stickman: React.FC<Props> = ({
  pose = 'parado', expressao = 'neutro', x, y = 0.82, escala = 1, cor = cores.traco, largura, altura,
}) => {
  const f = useCurrentFrame();
  const a = pose2angulos(pose, f);
  const s = (altura / 1080) * escala;
  const tremor = expressao === 'medo' ? Math.sin(f * 2.3) * 2.5 : 0;
  const respira = interpolate(Math.sin(f / 15), [-1, 1], [0, 3]);
  const coxa = 58, canela = 56, troncoLen = 115, braco = 48, antebraco = 46, R = 32;

  // pernas a partir do quadril (0,0)
  const perna = ([sup, inf]: [number, number]) => {
    const j = vec(sup, coxa);
    const p = vec(sup + inf, canela);
    return { joelho: j, pe: { x: j.x + p.x, y: j.y + p.y } };
  };
  const pE = perna(a.pE), pD = perna(a.pD);
  const chao = Math.max(pE.pe.y, pD.pe.y); // pé mais baixo encosta no chão
  const t = vec(180 + a.tronco, troncoLen);
  const ombro = { x: t.x, y: t.y + respira };
  const membro = (o: { x: number; y: number }, [sup, inf]: [number, number]) => {
    const c = vec(sup, braco);
    const m = vec(sup + inf, antebraco);
    return { cot: { x: o.x + c.x, y: o.y + c.y }, mao: { x: o.x + c.x + m.x, y: o.y + c.y + m.y } };
  };
  const bE = membro(ombro, a.bE), bD = membro(ombro, a.bD);
  const dir = vec(180 + a.tronco, R + 8);
  const cab = { x: ombro.x + dir.x, y: ombro.y + dir.y };
  const olho = expressao === 'medo' || expressao === 'surpresa' ? 6 : 4;
  const st = { stroke: cor, strokeWidth: 9, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  const lp = (pts: Array<{ x: number; y: number }>) => 'M' + pts.map((p) => `${p.x} ${p.y}`).join(' L');
  const O = { x: 0, y: 0 };
  return (
    <g transform={`translate(${x * largura + tremor} ${y * altura}) scale(${s}) translate(0 ${-chao})`}>
      <path d={lp([O, pE.joelho, pE.pe])} {...st} />
      <path d={lp([O, pD.joelho, pD.pe])} {...st} />
      <path d={lp([O, ombro])} {...st} />
      <path d={lp([ombro, bE.cot, bE.mao])} {...st} />
      <path d={lp([ombro, bD.cot, bD.mao])} {...st} />
      <circle cx={cab.x} cy={cab.y} r={R} {...st} fill={cores.fundo} />
      <circle cx={cab.x - 10} cy={cab.y - 4} r={olho} fill={cor} />
      <circle cx={cab.x + 10} cy={cab.y - 4} r={olho} fill={cor} />
      {expressao === 'medo' && <path d={`M${cab.x - 9} ${cab.y + 15} q9 -7 18 0`} {...st} strokeWidth={5} />}
      {expressao === 'surpresa' && <circle cx={cab.x} cy={cab.y + 14} r={6} {...st} strokeWidth={5} />}
      {expressao === 'alivio' && <path d={`M${cab.x - 9} ${cab.y + 11} q9 7 18 0`} {...st} strokeWidth={5} />}
    </g>
  );
};
