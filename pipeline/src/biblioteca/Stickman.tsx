import React from 'react';
import { useCurrentFrame, interpolate, random, staticFile } from 'remotion';
import banco from './rostos.json';

const ROSTOS = (banco as { rostos: Record<string, { arquivo: string }> }).rostos;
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
  corrupcao?: number; // 0 = normal, 1 = totalmente corrompido (formato incidente)
  rosto?: string; // id do Banco de Rostos (ex.: r03-apavorado); substitui a cabeça desenhada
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
  pose = 'parado', expressao = 'neutro', x, y = 0.82, escala = 1, cor = cores.traco, largura, altura, corrupcao = 0, rosto,
}) => {
  const f0 = useCurrentFrame();
  const c = corrupcao;
  // Corrupção alta: animação engasga (frames repetidos)
  const f = c >= 0.6 ? Math.floor(f0 / 4) * 4 : f0;
  const a = pose2angulos(pose, f);
  const s = (altura / 1080) * escala;
  const tremor = expressao === 'medo' ? Math.sin(f * 2.3) * 2.5 : 0;
  const respira = interpolate(Math.sin(f / 15), [-1, 1], [0, 3]);
  const coxa = 58 * (1 + 0.25 * c), canela = 56 * (1 + 0.25 * c), troncoLen = 115 * (1 + 0.3 * c);
  const braco = 48 * (1 + 0.7 * c), antebraco = 46 * (1 + 0.7 * c), R = 32 * (1 + 0.15 * c);
  const jx = c > 0.3 ? (random(`jx${f0}`) - 0.5) * 10 * c : 0, jy = c > 0.3 ? (random(`jy${f0}`) - 0.5) * 6 * c : 0;
  const inclina = 28 * c * Math.sin(f / 40);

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
  const st = { stroke: cor, strokeWidth: 9, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  const lp = (pts: Array<{ x: number; y: number }>) => 'M' + pts.map((p) => `${p.x} ${p.y}`).join(' L');
  const O = { x: 0, y: 0 };
  return (
    <g transform={`translate(${x * largura + tremor + jx} ${y * altura + jy}) scale(${s}) translate(0 ${-chao})`}>
      <path d={lp([O, pE.joelho, pE.pe])} {...st} />
      <path d={lp([O, pD.joelho, pD.pe])} {...st} />
      <path d={lp([O, ombro])} {...st} />
      <path d={lp([ombro, bE.cot, bE.mao])} {...st} />
      <path d={lp([ombro, bD.cot, bD.mao])} {...st} />
      <g transform={`rotate(${inclina} ${cab.x} ${cab.y})`}>
        {rosto && ROSTOS[rosto] ? (
          <image href={staticFile(`rostos/${ROSTOS[rosto].arquivo}`)} x={cab.x - R * 1.9} y={cab.y - R * 1.75} width={R * 3.8} height={R * 3.5} preserveAspectRatio="xMidYMid meet" />
        ) : (
          <>
            <circle cx={cab.x} cy={cab.y} r={R} {...st} fill={cores.fundo} />
            <Rosto cx={cab.x} cy={cab.y} r={R} cor={cor} expressao={expressao} c={c} f={f0} />
          </>
        )}
      </g>
    </g>
  );
};

// Rosto do stickman. Com c > 0.3 vira o rosto "incidente": olhos vazios, sorriso largo demais.
export const Rosto: React.FC<{ cx: number; cy: number; r: number; cor: string; expressao: Expressao; c: number; f: number; traco?: number }> = ({
  cx, cy, r, cor, expressao, c, f, traco = 5,
}) => {
  const k = r / 32; // escala relativa ao rosto padrão
  const st = { stroke: cor, strokeWidth: traco * k, strokeLinecap: 'round' as const, fill: 'none' };
  if (c <= 0.3) {
    const olho = (expressao === 'medo' || expressao === 'surpresa' ? 6 : 4) * k;
    return (
      <g>
        <circle cx={cx - 10 * k} cy={cy - 4 * k} r={olho} fill={cor} />
        <circle cx={cx + 10 * k} cy={cy - 4 * k} r={olho} fill={cor} />
        {expressao === 'medo' && <path d={`M${cx - 9 * k} ${cy + 15 * k} q${9 * k} ${-7 * k} ${18 * k} 0`} {...st} />}
        {expressao === 'surpresa' && <circle cx={cx} cy={cy + 14 * k} r={6 * k} {...st} />}
        {expressao === 'alivio' && <path d={`M${cx - 9 * k} ${cy + 11 * k} q${9 * k} ${7 * k} ${18 * k} 0`} {...st} />}
      </g>
    );
  }
  const t = (c - 0.3) / 0.7; // 0..1 dentro da faixa corrompida
  const ow = (6 + 5 * t) * k, oh = (8 + 12 * t) * k; // olhos esticam na vertical
  const pupila = random(`pis${Math.floor(f / 6)}`) < 0.1 * t ? 0 : 2.2 * k; // pupila some às vezes
  const largura = (14 + 30 * t) * k; // sorriso passa da cabeça
  const alturaS = (6 + 16 * t) * k;
  const yb = cy + 10 * k;
  const dentes = Math.round(4 + 8 * t);
  return (
    <g>
      <ellipse cx={cx - 11 * k} cy={cy - 6 * k} rx={ow} ry={oh} fill="#000" stroke={cor} strokeWidth={2 * k} />
      <ellipse cx={cx + 11 * k} cy={cy - 6 * k} rx={ow} ry={oh} fill="#000" stroke={cor} strokeWidth={2 * k} />
      <circle cx={cx - 11 * k} cy={cy - 6 * k + oh * 0.3} r={pupila} fill={cores.perigo} />
      <circle cx={cx + 11 * k} cy={cy - 6 * k + oh * 0.3} r={pupila} fill={cores.perigo} />
      <path d={`M${cx - largura} ${yb} Q${cx} ${yb + alturaS * 2.2} ${cx + largura} ${yb} Q${cx} ${yb + alturaS * 0.9} ${cx - largura} ${yb}Z`} fill="#000" stroke={cor} strokeWidth={2.5 * k} strokeLinejoin="round" />
      {Array.from({ length: dentes }).map((_, i) => {
        const u = (i + 1) / (dentes + 1);
        const xx = cx - largura + u * 2 * largura;
        const topo = yb + alturaS * 0.9 * 4 * u * (1 - u) * 0.5;
        const base = yb + alturaS * 2.2 * 4 * u * (1 - u) * 0.5;
        return <line key={i} x1={xx} y1={topo} x2={xx} y2={base} stroke={cor} strokeWidth={1.6 * k} />;
      })}
    </g>
  );
};
