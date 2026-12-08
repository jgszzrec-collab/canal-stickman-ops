import React from 'react';
import { AbsoluteFill, useCurrentFrame, Audio, Sequence, staticFile } from 'remotion';
import { StickChains } from '../biblioteca/StickChains';
import { estadoAtor, type Ator, type Acao } from '../biblioteca/Motor';

// ---------------------------------------------------------------------------
// TESTE 3D: cena de 10 s, 1920x1080 a 30 fps. Cenário e objeto 3D 100% em código
// (projeção em perspectiva calculada aqui, sem imagem). O personagem é o boneco
// atual (estilo chains v11) e só os rostos vêm do Banco de Rostos.
// História: ele entra numa sala vazia, acha um cubo, o cubo pula e assusta,
// ele encara, aponta, o cubo foge rolando e ele fica se achando.
// ---------------------------------------------------------------------------

const W = 1920, H = 1080, FPS = 30;
const HORIZONTE = 0.42 * H;
const FOCAL = 1400; // distância focal da câmera virtual (px)
const CAM = { x: 0, y: -520, z: -1500 }; // câmera virtual em coordenadas do mundo (y para baixo)

type V3 = { x: number; y: number; z: number };
// mundo -> tela (perspectiva simples, câmera olhando para +z)
const proj = (p: V3) => {
  const z = p.z - CAM.z;
  const s = FOCAL / z;
  return { x: W / 2 + (p.x - CAM.x) * s, y: HORIZONTE + (p.y - CAM.y) * s, s };
};

// ---------- cenário: parede + chão em perspectiva + luz ----------
const Sala: React.FC<{ t: number }> = ({ t }) => {
  const linhas: React.ReactNode[] = [];
  // linhas do piso que fogem para o ponto de fuga
  for (let i = -12; i <= 12; i++) {
    const a = proj({ x: i * 260, y: 0, z: 0 }), b = proj({ x: i * 260, y: 0, z: 6000 });
    linhas.push(<line key={`r${i}`} x1={a.x} y1={a.y + 0} x2={b.x} y2={b.y} stroke="#c9c3b6" strokeWidth={2} opacity={0.7} />);
  }
  // linhas horizontais do piso, mais juntas ao longe
  for (let k = 0; k < 18; k++) {
    const z = -600 + k * k * 22;
    const a = proj({ x: -6000, y: 0, z }), b = proj({ x: 6000, y: 0, z });
    linhas.push(<line key={`h${k}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#c9c3b6" strokeWidth={2} opacity={0.6} />);
  }
  const pisca = 0.97 + 0.03 * Math.sin(t * 7.3) * Math.sin(t * 2.1);
  return (
    <svg width={W} height={H} style={{ position: 'absolute' }}>
      <defs>
        <linearGradient id="parede" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f3efe6" />
          <stop offset="1" stopColor="#e2dccf" />
        </linearGradient>
        <linearGradient id="piso" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d8d1c2" />
          <stop offset="1" stopColor="#efeadf" />
        </linearGradient>
        <radialGradient id="luz" cx="0.5" cy="0.15" r="0.75">
          <stop offset="0" stopColor="#fff" stopOpacity={0.55 * pisca} />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="vinheta" cx="0.5" cy="0.5" r="0.75">
          <stop offset="0.6" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.28" />
        </radialGradient>
      </defs>
      <rect width={W} height={HORIZONTE + 1} fill="url(#parede)" />
      {/* rodapé */}
      <rect y={HORIZONTE - 14} width={W} height={14} fill="#cfc7b6" />
      <rect y={HORIZONTE} width={W} height={H - HORIZONTE} fill="url(#piso)" />
      {linhas}
      {/* quadro na parede (formas em código) */}
      <g transform={`translate(${W * 0.22} ${HORIZONTE * 0.32})`}>
        <rect width={260} height={170} fill="#fff" stroke="#8a7f6a" strokeWidth={10} />
        <path d="M20 140 L95 60 L150 115 L185 85 L240 140 Z" fill="#9db7c9" />
        <circle cx={195} cy={45} r={20} fill="#f0c766" />
      </g>
      {/* luminária pendurada */}
      <line x1={W / 2} y1={0} x2={W / 2} y2={70} stroke="#555" strokeWidth={4} />
      <path d={`M${W / 2 - 60} 110 Q${W / 2} 40 ${W / 2 + 60} 110 Z`} fill="#3d3d3d" />
      <rect width={W} height={H} fill="url(#luz)" />
      <rect width={W} height={H} fill="url(#vinheta)" />
    </svg>
  );
};

// ---------- cubo 3D projetado ----------
const rot = (p: V3, ay: number, ax: number, az: number): V3 => {
  let { x, y, z } = p;
  // yaw (eixo y)
  let c = Math.cos(ay), s = Math.sin(ay);
  [x, z] = [x * c + z * s, -x * s + z * c];
  // pitch (eixo x)
  c = Math.cos(ax); s = Math.sin(ax);
  [y, z] = [y * c - z * s, y * s + z * c];
  // roll (eixo z)
  c = Math.cos(az); s = Math.sin(az);
  [x, y] = [x * c - y * s, x * s + y * c];
  return { x, y, z };
};
const LUZ = (() => { const l = { x: -0.5, y: -0.8, z: -0.4 }; const n = Math.hypot(l.x, l.y, l.z); return { x: l.x / n, y: l.y / n, z: l.z / n }; })();

const Cubo: React.FC<{ centro: V3; lado: number; ay: number; ax: number; az: number; squash: number; cor: [number, number, number] }> = ({ centro, lado, ay, ax, az, squash, cor }) => {
  const h = lado / 2;
  const vs: V3[] = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) vs.push({ x: sx * h * (1 + 0.25 * squash), y: sy * h * (1 - 0.3 * squash), z: sz * h * (1 + 0.25 * squash) });
  const mundo = vs.map((v) => { const r = rot(v, ay, ax, az); return { x: r.x + centro.x, y: r.y + centro.y, z: r.z + centro.z }; });
  const faces = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]];
  const desenho = faces.map((f) => {
    const [a, b, c] = f.map((i) => mundo[i]);
    const u = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }, v = { x: c.x - a.x, y: c.y - a.y, z: c.z - a.z };
    let n = { x: u.y * v.z - u.z * v.y, y: u.z * v.x - u.x * v.z, z: u.x * v.y - u.y * v.x };
    const ln = Math.hypot(n.x, n.y, n.z) || 1; n = { x: n.x / ln, y: n.y / ln, z: n.z / ln };
    const cx = f.reduce((s, i) => s + mundo[i].x, 0) / 4, cy = f.reduce((s, i) => s + mundo[i].y, 0) / 4, cz = f.reduce((s, i) => s + mundo[i].z, 0) / 4;
    const paraCam = { x: CAM.x - cx, y: CAM.y - cy, z: CAM.z - cz };
    const visivel = n.x * paraCam.x + n.y * paraCam.y + n.z * paraCam.z > 0;
    const luz = Math.max(0, -(n.x * LUZ.x + n.y * LUZ.y + n.z * LUZ.z));
    const k = n.y < -0.6 ? 1.12 : 0.62 + 0.4 * luz + 0.12 * Math.abs(n.x); // topo mais claro, laterais em tons diferentes
    const pts = f.map((i) => proj(mundo[i])).map((p) => `${p.x},${p.y}`).join(' ');
    return { visivel, prof: cz, pts, fill: `rgb(${Math.min(255, Math.round(cor[0] * k))},${Math.min(255, Math.round(cor[1] * k))},${Math.min(255, Math.round(cor[2] * k))})` };
  }).filter((f) => f.visivel).sort((a, b) => b.prof - a.prof);
  // sombra no chão: encolhe quando o cubo sobe
  const alturaChao = -centro.y - h;
  const sb = proj({ x: centro.x, y: 0, z: centro.z });
  const fs = Math.max(0.25, 1 - alturaChao / 500);
  return (
    <svg width={W} height={H} style={{ position: 'absolute' }}>
      <ellipse cx={sb.x} cy={sb.y} rx={lado * sb.s * 0.75 * fs} ry={lado * sb.s * 0.16 * fs} fill="#000" opacity={0.22 * fs} />
      {desenho.map((f, i) => <polygon key={i} points={f.pts} fill={f.fill} stroke="#1a1a1a" strokeWidth={5} strokeLinejoin="round" />)}
    </svg>
  );
};

// ---------- linha do tempo do cubo ----------
const ss = (u: number) => { const x = Math.min(1, Math.max(0, u)); return x * x * (3 - 2 * x); };
const pulo = (t: number, t0: number, dur: number, alt: number) => { const u = (t - t0) / dur; return u > 0 && u < 1 ? 4 * alt * u * (1 - u) : 0; };
const estadoCubo = (t: number) => {
  const lado = 230;
  let x = 380, z = 250, ay = 0.5 + t * 0.25, ax = 0, az = 0, squash = 0;
  // pulo 1 (3,0 s): assusta o personagem
  let y = -pulo(t, 3.0, 0.55, 260);
  if (t > 3.0 && t < 3.55) { ay += ss((t - 3.0) / 0.55) * Math.PI / 2; ax = Math.sin(((t - 3.0) / 0.55) * Math.PI) * 0.35; }
  if (t >= 3.55) ay += Math.PI / 2;
  if (t > 2.82 && t < 3.0) squash = Math.sin(((t - 2.82) / 0.18) * Math.PI) * 0.6; // antecipação
  if (t > 3.55 && t < 3.75) squash = Math.sin(((t - 3.55) / 0.2) * Math.PI) * 0.7; // pouso
  // tremidinha (5,9 s) quando ele aponta
  if (t > 5.9 && t < 6.4) az = Math.sin((t - 5.9) * 50) * 0.06;
  // foge rolando para a direita (6,6 s)
  if (t > 6.6) {
    const u = Math.min(1, (t - 6.6) / 1.2);
    x += ss(u) * 1700;
    az = ss(u) * Math.PI * 2.5; // rola
    y -= Math.abs(Math.sin(az * 2)) * 30;
  }
  y -= lado / 2;
  return { centro: { x, y, z }, lado, ay, ax, az, squash };
};

// ---------- personagem (boneco v11) ----------
const ATOR: Ator = { id: 'ele', x: -0.12, rosto: 'r09-inexpressivo', olhar: 1, escala: 1.6, estilo: 'chains' };
const A = (t: number, tipo: string, extra: Record<string, unknown> = {}) => ({ t, ator: 'ele', tipo, ...extra }) as unknown as Acao;
const ACOES: Acao[] = [
  A(0.2, 'andar', { ate: 0.36, dur: 1.5 }),
  A(1.8, 'rosto', { rosto: 'r12-debochado' }), A(1.8, 'pose', { pose: 'falando' }),       // "hm, um cubo"
  A(3.0, 'rosto', { rosto: 'r01-chocado' }), A(3.0, 'susto'),                               // cubo pula: susto
  A(3.6, 'rosto', { rosto: 'r03-apavorado' }), A(3.6, 'pose', { pose: 'encolhido' }),
  A(4.5, 'rosto', { rosto: 'r07-tenso' }), A(4.5, 'pose', { pose: 'agachado' }),            // mão na cintura, encarando
  A(5.6, 'rosto', { rosto: 'r06-malicioso' }), A(5.6, 'pose', { pose: 'apontando' }),       // aponta pro cubo
  A(6.7, 'rosto', { rosto: 'r12-debochado' }), A(6.7, 'pose', { pose: 'abertos' }),         // cubo foge
  A(7.6, 'rosto', { rosto: 'r13-zoeiro' }), A(7.6, 'pose', { pose: 'cobrindo' }),           // braços cruzados, se achando
  A(8.7, 'pose', { pose: 'comemorando' }),
];
const ATOR_LISTA = [ATOR];

export const Teste3D: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / FPS;
  const e = estadoAtor(ATOR_LISTA[0], ACOES, t);
  const cubo = estadoCubo(t);
  // câmera do estilo: avanço lento e linear; corte seco mais perto no susto
  const fechado = t >= 3.0 && t < 4.5;
  const zoom = fechado ? 1.28 + (t - 3.0) * 0.03 : 1 + t * 0.008;
  const fx = fechado ? W * 0.47 : W / 2, fy = fechado ? H * 0.52 : H / 2;
  // personagem em escala de profundidade (z = 0 no chão do mundo)
  const CHAO_Y = proj({ x: 0, y: 0, z: 0 }).y;
  const px = e.x * W;
  return (
    <AbsoluteFill style={{ background: '#e9e4d8', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', width: W, height: H, transformOrigin: '0 0', transform: `translate(${W / 2}px, ${H / 2}px) scale(${zoom}) translate(${-fx}px, ${-fy}px)` }}>
        <Sala t={t} />
        <Cubo {...cubo} cor={[240, 150, 60]} />
        <svg width={W} height={H} style={{ position: 'absolute' }}>
          <ellipse cx={px} cy={CHAO_Y + 6} rx={95} ry={16} fill="#000" opacity={0.18} />
          <StickChains x={px / W} y={CHAO_Y / H} olhar={e.olhar} dy={e.dy} opacidade={e.opacidade} rosto={e.rosto} escala={1.6} angulos={e.angulos} squash={e.squash} largura={W} altura={H} />
        </svg>
      </div>
      <Sequence from={Math.round(3.0 * FPS)}><Audio src={staticFile('sfx/susto.mp3')} volume={0.7} /></Sequence>
      <Sequence from={Math.round(6.6 * FPS)}><Audio src={staticFile('sfx/whoosh.mp3')} volume={0.6} /></Sequence>
      <Audio src={staticFile('sfx/batida.mp3')} volume={0.3} />
    </AbsoluteFill>
  );
};
