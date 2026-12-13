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

const ROUPA = '#262a33', ROUPA_BORDA = '#4b5670', CALCA = '#1b1c22', LUVA = '#34343a', SOMBRA_ROSTO = '#0b0b0e';

const Faca: React.FC<{ m: Pt; ang: number; s?: number }> = ({ m, ang, s = 1 }) => {
  const ux = Math.sin(rad(ang)), uy = -Math.cos(rad(ang)), nx = -uy, ny = ux;
  const a = { x: m.x - ux * 9 * s, y: m.y - uy * 9 * s }, b = { x: m.x + ux * 6 * s, y: m.y + uy * 6 * s };
  const ponta = { x: b.x + ux * 42 * s, y: b.y + uy * 42 * s };
  return (
    <g>
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#3b2a20" strokeWidth={7 * s} strokeLinecap="round" />
      <polygon points={`${b.x + nx * 4.5 * s},${b.y + ny * 4.5 * s} ${ponta.x},${ponta.y} ${b.x - nx * 2 * s},${b.y - ny * 2 * s}`} fill="#d7dde3" />
      <line x1={b.x + nx * 3.6 * s} y1={b.y + ny * 3.6 * s} x2={ponta.x} y2={ponta.y} stroke="#ffffff" strokeWidth={1.4 * s} opacity={0.9} />
    </g>
  );
};

const Mao: React.FC<{ m: Pt; r: number; dedo?: boolean }> = ({ m, r, dedo }) => (
  <g>
    <circle cx={m.x} cy={m.y} r={r} fill={LUVA} />
    {dedo && <line x1={m.x} y1={m.y} x2={m.x} y2={m.y - r * 2.4} stroke={LUVA} strokeWidth={r * 0.7} strokeLinecap="round" />}
  </g>
);

// cabeça com capuz (centro do crânio em (0,0)); usada em pé e deitado
export const CabecaCapuz: React.FC<{ boca?: string; olhos?: number; luz?: number; t?: number }> = ({ boca = 'X', olhos = 1, luz = 0 }) => {
  const [ab, larg] = ABERTURA_BOCA[boca] ?? [0, 0];
  const oy = Math.max(0.12, olhos);
  return (
    <g>
      <path d="M -36 18 C -42 -20 -28 -46 0 -48 C 28 -46 42 -20 36 18 C 24 30 -24 30 -36 18 Z" fill={ROUPA} stroke={ROUPA_BORDA} strokeWidth={2} />
      <ellipse cx={0} cy={2} rx={21} ry={25} fill={SOMBRA_ROSTO} />
      {luz > 0 && <ellipse cx={0} cy={6} rx={17} ry={19} fill="#6b5a4c" opacity={0.35 * luz} />}
      {[-8.5, 8.5].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy={-3} rx={4.2} ry={2.8 * oy} fill="#e8e2d2" />
          {oy > 0.3 && <circle cx={x + (x < 0 ? 0.8 : -0.8)} cy={-3} r={1.5} fill="#0a0a0a" />}
          {oy > 0.3 && <circle cx={x + 1.4} cy={-4} r={0.6} fill="#fff" />}
        </g>
      ))}
      <path d="M -9 -8 L -3 -6.5 M 9 -8 L 3 -6.5" stroke="#000" strokeWidth={1.6} />
      {ab < 0.05 ? (
        <line x1={-6.5} y1={11} x2={6.5} y2={11} stroke="#6e5a50" strokeWidth={1.8} strokeLinecap="round" />
      ) : (
        <g>
          <ellipse cx={0} cy={11.5} rx={6.5 * larg + 1.5} ry={1 + 5 * ab} fill="#1d0707" stroke="#6e5a50" strokeWidth={1.4} />
          {ab > 0.5 && <rect x={-4.5 * larg} y={11.5 - (1 + 5 * ab) + 0.6} width={9 * larg} height={1.6} fill="#bdb6a6" />}
        </g>
      )}
    </g>
  );
};

// Intruso inteiro, em pé ou agachado. (x, y) = pés na tela; s = px por unidade local.
export const Intruso: React.FC<{ x: number; y: number; s: number; pose: PoseIntruso; op?: number }> = ({ x, y, s, pose, op = 1 }) => {
  const ag = pose.ag ?? 0, pes = pose.pes ?? 16;
  const quadril = { x: 0, y: -158 + 78 * ag };
  const trA = rad(pose.tronco ?? 0) + rad(10) * ag;
  const pesc = { x: quadril.x + Math.sin(trA) * 132, y: quadril.y - Math.cos(trA) * 132 };
  const ombE = { x: pesc.x - 30, y: pesc.y + 12 }, ombD = { x: pesc.x + 30, y: pesc.y + 12 };
  const peE = { x: -pes - 10 * ag, y: 0 }, peD = { x: pes + 10 * ag, y: 0 };
  const qE = { x: quadril.x - 12, y: quadril.y }, qD = { x: quadril.x + 12, y: quadril.y };
  const pernaE = ik(qE, peE, 82, 80, 1), pernaD = ik(qD, peD, 82, 80, -1);
  const mE0 = pose.mE ?? { x: -40, y: 140 }, mD0 = pose.mD ?? { x: 40, y: 140 };
  const bE = ik(ombE, { x: pesc.x + mE0.x, y: pesc.y + mE0.y }, 74, 70, -1);
  const bD = ik(ombD, { x: pesc.x + mD0.x, y: pesc.y + mD0.y }, 74, 70, mD0.y < 20 ? -1 : 1);
  const cab = { x: pesc.x, y: pesc.y - 40 };
  const tronco = `M ${ombE.x - 4} ${ombE.y - 4} Q ${pesc.x} ${pesc.y - 12} ${ombD.x + 4} ${ombD.y - 4} Q ${ombD.x + 2} ${pesc.y + 70} ${qD.x + 8} ${quadril.y + 6} L ${qE.x - 8} ${quadril.y + 6} Q ${ombE.x - 2} ${pesc.y + 70} ${ombE.x - 4} ${ombE.y - 4} Z`;
  return (
    <g opacity={op} transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={0} cy={0} rx={60} ry={9} fill="#000" opacity={0.35} />
      {[[qE, pernaE, peE, -1], [qD, pernaD, peD, 1]].map(([q, p, pe, lado], i) => {
        const pp = p as { meio: Pt; fim: Pt };
        return (
          <g key={i}>
            <Osso a={q as Pt} b={pp.meio} w={19} cor={CALCA} />
            <Osso a={pp.meio} b={pp.fim} w={16} cor={CALCA} />
            <ellipse cx={(pe as Pt).x + (lado as number) * 8} cy={-5} rx={17} ry={7} fill="#0d0d10" />
          </g>
        );
      })}
      {/* braço de trás (E) atrás do tronco */}
      <Osso a={ombE} b={bE.meio} w={17} cor={ROUPA} />
      <Osso a={bE.meio} b={bE.fim} w={15} cor={ROUPA} />
      <Mao m={bE.fim} r={8} />
      {pose.faca === 'E' && <Faca m={bE.fim} ang={pose.facaAng ?? 0} />}
      <path d={tronco} fill={ROUPA} stroke={ROUPA_BORDA} strokeWidth={2} strokeLinejoin="round" />
      <path d={`M ${pesc.x - 14} ${pesc.y + 50} L ${pesc.x + 14} ${pesc.y + 50} L ${pesc.x + 18} ${pesc.y + 76} L ${pesc.x - 18} ${pesc.y + 76} Z`} fill="#1d2027" />
      <g transform={`translate(${cab.x} ${cab.y}) rotate(${pose.cab ?? 0})`}>
        <CabecaCapuz boca={pose.boca} olhos={pose.olhos} />
      </g>
      <Osso a={ombD} b={bD.meio} w={17} cor={ROUPA} />
      <Osso a={bD.meio} b={bD.fim} w={15} cor={ROUPA} />
      <Mao m={bD.fim} r={8} dedo={pose.dedo} />
      {pose.faca === 'D' && <Faca m={bD.fim} ang={pose.facaAng ?? 0} />}
    </g>
  );
};

// Intruso deitado de bruços embaixo da cama, olhando para a câmera: só cabeça, ombros e braços.
export const IntrusoDeitado: React.FC<{ x: number; y: number; s: number; boca?: string; olhos?: number; luz?: number; maoD?: Pt; maoE?: Pt; faca?: boolean; escuro?: number }> = ({ x, y, s, boca, olhos, luz = 0, maoD, maoE, faca, escuro = 0 }) => {
  const oE = { x: x - 40 * s, y: y + 22 * s }, oD = { x: x + 40 * s, y: y + 22 * s };
  const mD = maoD ?? { x: x + 55 * s, y: y + 40 * s }, mE = maoE ?? { x: x - 55 * s, y: y + 40 * s };
  return (
    <g>
      <ellipse cx={x} cy={y + 30 * s} rx={62 * s} ry={20 * s} fill={ROUPA} stroke={ROUPA_BORDA} strokeWidth={2 * s} />
      {[[oE, mE], [oD, mD]].map(([o, m], i) => (
        <g key={i}>
          <line x1={o.x} y1={o.y} x2={m.x} y2={m.y} stroke={ROUPA} strokeWidth={22 * s} strokeLinecap="round" />
          <circle cx={m.x} cy={m.y} r={10 * s} fill={LUVA} />
        </g>
      ))}
      {faca && <Faca m={mD} ang={-60} s={s} />}
      <g transform={`translate(${x} ${y}) scale(${s})`}><CabecaCapuz boca={boca} olhos={olhos} luz={luz} /></g>
      {escuro > 0 && <ellipse cx={x} cy={y + 15 * s} rx={95 * s} ry={70 * s} fill="#000" opacity={escuro} />}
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
