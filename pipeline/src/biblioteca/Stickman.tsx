import React from 'react';
import { useCurrentFrame, interpolate, random, staticFile } from 'remotion';
import banco from './rostos.json';

const ROSTOS = (banco as { rostos: Record<string, { arquivo: string }> }).rostos;
import { cores } from './tema';

export type Pose = 'parado' | 'andando' | 'correndo' | 'encolhido' | 'apontando' | 'susto' | 'agachado' | 'cobrindo' | 'dancando' | 'pulando' | 'comemorando' | 'pouso' | 'acenando' | 'ombros' | 'abertos' | 'falando';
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
  olhar?: 1 | -1; // 1 = virado para a direita, -1 = esquerda
  dy?: number; // deslocamento vertical em px do cenário (pulo, susto)
  opacidade?: number;
  angulos?: Angulos; // calculado pelo Motor v2 (com mistura entre poses); se ausente usa a pose
  cartoon?: boolean; // estilo v2: cabeça grande, tronco curto, pés, sombra no chão
  squash?: number; // achatamento no pouso (0..1)
};

// Ângulos em graus (0 = para baixo, positivo = para a frente).
// Cada membro tem dois segmentos: [superior, inferior relativo ao superior].
export type Angulos = { tronco: number; bE: [number, number]; bD: [number, number]; pE: [number, number]; pD: [number, number]; cabeca: number };

const perna = (p: number, amp: number, joelho: number): [number, number] => {
  // coxa oscila; joelho dobra na fase de balanço (quando a perna vem para a frente)
  const coxa = amp * Math.sin(p);
  const balanco = Math.max(0, Math.cos(p));
  return [coxa, -joelho * Math.pow(balanco, 1.4) - 6];
};
const braco = (p: number, amp: number, cotovelo: number): [number, number] => [-amp * Math.sin(p), cotovelo + 0.4 * cotovelo * Math.max(0, -Math.sin(p))];

// fase: radianos do ciclo (caminhada/corrida); t: segundos (respiração, balanço)
// ---------- Dança por poses-chave (tiradas da referência) com interpolação Catmull-Rom ----------
type Vet = number[];
const paraVet = (a: Angulos): Vet => [a.tronco, a.cabeca, ...a.bE, ...a.bD, ...a.pE, ...a.pD];
const deVet = (v: Vet): Angulos => ({ tronco: v[0], cabeca: v[1], bE: [v[2], v[3]], bD: [v[4], v[5]], pE: [v[6], v[7]], pD: [v[8], v[9]] });
// espelha a pose (frontal): troca lado esquerdo/direito e inverte os ângulos
const espelho = (a: Angulos): Angulos => ({ tronco: -a.tronco, cabeca: -a.cabeca, bE: [-a.bD[0], -a.bD[1]], bD: [-a.bE[0], -a.bE[1]], pE: [-a.pD[0], -a.pD[1]], pD: [-a.pE[0], -a.pE[1]] });
const K_CHUTE: Angulos = { tronco: -8, cabeca: 22, bE: [-112, 295], bD: [55, -125], pE: [-85, 70], pD: [6, -3] };
const K_AGACHA: Angulos = { tronco: 0, cabeca: -14, bE: [-62, 132], bD: [62, -132], pE: [-52, 42], pD: [52, -42] };
const K_SOBE: Angulos = { tronco: 4, cabeca: 12, bE: [-105, 290], bD: [105, -290], pE: [-14, 6], pD: [14, -6] };
const CHAVES_DANCA: Angulos[] = [K_CHUTE, K_AGACHA, K_SOBE, espelho(K_CHUTE), espelho(K_AGACHA), espelho(K_SOBE)];
const CICLO_DANCA = 1.6; // s para as 6 chaves (0,27 s cada)
const catmull = (p0: number, p1: number, p2: number, p3: number, u: number) =>
  0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u * u * u);
export const amostraChaves = (chaves: Angulos[], ciclo: number, t: number): Angulos => {
  const n = chaves.length;
  const pos = (((t / ciclo) * n) % n + n) % n;
  const i = Math.floor(pos), u = pos - i;
  const g = (k: number) => paraVet(chaves[(k + n) % n]);
  const [v0, v1, v2, v3] = [g(i - 1), g(i), g(i + 1), g(i + 2)];
  return deVet(v1.map((_, k) => catmull(v0[k], v1[k], v2[k], v3[k], u)));
};
// overlap: braços atrasam 0,05 s e a cabeça 0,09 s em relação ao corpo
const dancaKey = (t: number): Angulos => {
  const corpo = amostraChaves(CHAVES_DANCA, CICLO_DANCA, t);
  const bracos = amostraChaves(CHAVES_DANCA, CICLO_DANCA, t - 0.05);
  const cab = amostraChaves(CHAVES_DANCA, CICLO_DANCA, t - 0.09);
  return { ...corpo, bE: bracos.bE, bD: bracos.bD, cabeca: cab.cabeca };
};

export const angulosDaPose = (pose: Pose, fase: number, t: number): Angulos => {
  const resp = Math.sin(t * 2.2);
  switch (pose) {
    case 'andando':
      return { tronco: 6 + 3 * Math.sin(2 * fase), bE: braco(fase, 34, 55), bD: braco(fase + Math.PI, 34, 55), pE: perna(fase, 30, 65), pD: perna(fase + Math.PI, 30, 65), cabeca: 6 * Math.sin(fase) };
    case 'correndo':
      return { tronco: 16 + 3 * Math.sin(2 * fase), bE: braco(fase, 62, 85), bD: braco(fase + Math.PI, 62, 85), pE: perna(fase, 48, 100), pD: perna(fase + Math.PI, 48, 100), cabeca: -6 + 3 * Math.sin(2 * fase) };
    case 'dancando':
      return dancaKey(t);
    case 'pulando':
      return { tronco: 6, bE: [150, 30], bD: [-150, -30], pE: [70, -110], pD: [40, -100], cabeca: -8 };
    case 'pouso':
      return { tronco: 18, bE: [60, 40], bD: [-40, -40], pE: [55, -100], pD: [-30, -70], cabeca: 6 };
    case 'comemorando': {
      const d = t * 2 * Math.PI * 2;
      return { tronco: 4 * Math.sin(d), bE: [-100 - 6 * Math.sin(d), -55], bD: [100 - 6 * Math.sin(d), 55], pE: [-8, -6 - 14 * Math.max(0, Math.sin(d))], pD: [8, 6 + 14 * Math.max(0, -Math.sin(d))], cabeca: 10 * Math.sin(d) };
    }
    case 'encolhido':
      return { tronco: 22 + resp, bE: [35, 110], bD: [20, 115], pE: [80, -120], pD: [65, -125], cabeca: 10 };
    case 'agachado':
      return { tronco: 32 + resp, bE: [55, 95], bD: [38, 100], pE: [95, -150], pD: [75, -140], cabeca: -8 };
    case 'susto':
      return { tronco: -12, bE: [150, 25], bD: [-150, -25], pE: [24, 4], pD: [-24, 4], cabeca: -10 };
    case 'cobrindo':
      return { tronco: 8 + resp, bE: [160, 40], bD: [175, 30], pE: [10, -4], pD: [-10, -4], cabeca: 12 };
    case 'apontando':
      return { tronco: 0 + 0.6 * resp, bE: [-6, 4], bD: [95, -4], pE: [-4, 1], pD: [4, -1], cabeca: 4 };
    case 'acenando': { // braço direito no alto, antebraço balançando
      const w = Math.sin(t * 2 * Math.PI * 2.2);
      return { tronco: -5 + resp, bE: [-8, 4], bD: [80, 60 + 15 * w], pE: [-6, 0], pD: [6, 0], cabeca: -12 + 2 * w };
    }
    case 'ombros': // "sei lá": cotovelos pra fora, antebraços pra cima
      return { tronco: 0, bE: [-58, -62], bD: [58, 62], pE: [-4, 1], pD: [4, -1], cabeca: 14 + 1.5 * resp };
    case 'abertos': // braços abertos apresentando
      return { tronco: 0 + 0.5 * resp, bE: [-100, -48], bD: [100, 48], pE: [-7, 0], pD: [7, 0], cabeca: -5 };
    case 'falando': { // gesticula com uma mão enquanto fala
      const g = Math.sin(t * 2 * Math.PI * 0.8), g2 = Math.sin(t * 2 * Math.PI * 1.6 + 1);
      return { tronco: 1.5 * g, bE: [-6, 4], bD: [38 + 8 * g, 72 + 14 * g2], pE: [-4, 1], pD: [4, -1], cabeca: 5 * g };
    }
    default: // parado (de frente): braços caídos ao lado do corpo, respiração e leve troca de peso
      { const b = Math.sin(t * 2 * Math.PI * 0.45); return { tronco: 1.5 * b, bE: [-14 - 2 * b, 6], bD: [14 - 2 * b, -6], pE: [-6 + b, 0], pD: [6 + b, 0], cabeca: 3 * Math.sin(t * 1.1) }; }
  }
};

const mixA = (a: Angulos, b: Angulos, k: number): Angulos => {
  const m = (x: number, y: number) => x + (y - x) * k;
  const m2 = (x: [number, number], y: [number, number]): [number, number] => [m(x[0], y[0]), m(x[1], y[1])];
  return { tronco: m(a.tronco, b.tronco), bE: m2(a.bE, b.bE), bD: m2(a.bD, b.bD), pE: m2(a.pE, b.pE), pD: m2(a.pD, b.pD), cabeca: m(a.cabeca, b.cabeca) };
};
export const misturar = mixA;

// Compatibilidade com o motor antigo (fase pela contagem de frames)
const pose2angulos = (pose: Pose, f: number): Angulos => angulosDaPose(pose, pose === 'correndo' ? f / 2.5 : f / 4, f / 30);

const vec = (ang: number, len: number) => ({ x: Math.sin((ang * Math.PI) / 180) * len, y: Math.cos((ang * Math.PI) / 180) * len });

export const Stickman: React.FC<Props> = ({
  pose = 'parado', expressao = 'neutro', x, y = 0.82, escala = 1, cor = cores.traco, largura, altura, corrupcao = 0, rosto, olhar = 1, dy = 0, opacidade = 1, angulos, cartoon = false, squash = 0,
}) => {
  const f0 = useCurrentFrame();
  const c = corrupcao;
  // Corrupção alta: animação engasga (frames repetidos)
  const f = c >= 0.6 ? Math.floor(f0 / 4) * 4 : f0;
  const a = angulos ?? pose2angulos(pose, f);
  const s = (altura / 1080) * escala;
  const tremor = expressao === 'medo' ? Math.sin(f * 2.3) * 2.5 : 0;
  const respira = interpolate(Math.sin(f / 15), [-1, 1], [0, 3]);
  const coxa = 58 * (1 + 0.25 * c), canela = 56 * (1 + 0.25 * c), troncoLen = (cartoon ? 108 : 115) * (1 + 0.3 * c);
  const braco = (cartoon ? 70 : 48) * (1 + 0.7 * c), antebraco = (cartoon ? 60 : 46) * (1 + 0.7 * c), R = 32 * (1 + 0.15 * c);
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
  const dir = vec(180 + a.tronco, cartoon ? R * 1.75 : R + 8);
  const cab = { x: ombro.x + dir.x, y: ombro.y + dir.y };
  const st = { stroke: cor, strokeWidth: cartoon ? 8 : 9, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  const lp = (pts: Array<{ x: number; y: number }>) => {
    if (!cartoon || pts.length !== 3) return 'M' + pts.map((p) => `${p.x} ${p.y}`).join(' L');
    // segmentos retos com cotovelo/joelho levemente arredondado (como na referência)
    const [a0, j, b0] = pts;
    const k = 0.22;
    const p1 = { x: j.x + (a0.x - j.x) * k, y: j.y + (a0.y - j.y) * k }, p2 = { x: j.x + (b0.x - j.x) * k, y: j.y + (b0.y - j.y) * k };
    return `M${a0.x} ${a0.y} L${p1.x} ${p1.y} Q${j.x} ${j.y} ${p2.x} ${p2.y} L${b0.x} ${b0.y}`;
  };
  const O = { x: 0, y: 0 };
  return (
    <>
    {cartoon && <ellipse cx={x * largura} cy={y * altura + 4} rx={60 * s * Math.max(0.4, 1 + dy / 400)} ry={9 * s} fill="rgba(0,0,0,0.13)" opacity={opacidade} />}
    <g opacity={opacidade} transform={`translate(${x * largura + tremor + jx} ${y * altura + jy + dy}) scale(${s * olhar * (1 + 0.12 * squash)} ${s * (1 - 0.18 * squash)}) translate(0 ${-chao})`}>
      <path d={lp([O, pE.joelho, pE.pe])} {...st} />
      <path d={lp([O, pD.joelho, pD.pe])} {...st} />
      {cartoon && <path d={`M${pE.pe.x} ${pE.pe.y} l16 1`} {...st} />}
      {cartoon && <path d={`M${pD.pe.x} ${pD.pe.y} l16 1`} {...st} />}
      <path d={cartoon ? `M0 0 Q${ombro.x * 0.5 - a.tronco * 0.25} ${ombro.y * 0.5} ${ombro.x} ${ombro.y}` : lp([O, ombro])} {...st} />
      <path d={lp([ombro, bE.cot, bE.mao])} {...st} />
      <path d={lp([ombro, bD.cot, bD.mao])} {...st} />
      <g transform={`rotate(${inclina + a.cabeca} ${cab.x} ${cab.y})`}>
        {rosto && ROSTOS[rosto] ? (
          <image href={staticFile(`rostos/${ROSTOS[rosto].arquivo}`)} x={cab.x - R * (cartoon ? 2.4 : 1.9)} y={cab.y - R * (cartoon ? 2.5 : 1.75)} width={R * (cartoon ? 4.8 : 3.8)} height={R * (cartoon ? 4.4 : 3.5)} preserveAspectRatio="xMidYMid meet" />
        ) : (
          <>
            <circle cx={cab.x} cy={cab.y} r={R} {...st} fill={cores.fundo} />
            <Rosto cx={cab.x} cy={cab.y} r={R} cor={cor} expressao={expressao} c={c} f={f0} />
          </>
        )}
      </g>
    </g>
    </>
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
