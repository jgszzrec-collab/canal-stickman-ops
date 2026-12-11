import React from 'react';
import { AbsoluteFill, useCurrentFrame, Audio, Sequence, staticFile, Easing } from 'remotion';
import { StickChains } from '../biblioteca/StickChains';
import { estadoAtor, type Ator, type Acao } from '../biblioteca/Motor';
import { Apartamento, PORTA } from '../biblioteca/cenarios3d/Apartamento';
import { Cam, proj } from '../biblioteca/cenarios3d/motor3d';
import { Grao } from '../biblioteca/Efeitos';

// ---------------------------------------------------------------------------
// CURTO-01 "Três batidas" (30 s, 1920x1080, 30 fps).
// Roteiro: episodios/CURTO-01/roteiro.md · Voz: Sombra grave (narrar.py) · Cenário 3D: Apartamento
// Personagem 2D: StickChains v11. Sem música: só batidas, passos, ambiente e impacto.
// ---------------------------------------------------------------------------
const W = 1920, H = 1080, FPS = 30;
export const CURTO01_FRAMES = 30 * FPS;

// ----- trilha de voz (início de cada trecho em segundos; tempos das palavras em audio/timestamps.json)
const VOZ = [
  { arq: 'seq-1.wav', t: 1.7 },
  { arq: 'seq-2.wav', t: 5.75 },
  { arq: 'seq-3.wav', t: 12.6 },
  { arq: 'seq-4.wav', t: 21.9, ate: 1.95 },         // "Aí bateram de novo, três vezes,"
  { arq: 'seq-4.wav', t: 25.6, de: 2.05 },          // "só que dessa vez... a batida veio de dentro do meu armário."
];
const BATIDAS_PORTA = [0.15, 0.75, 1.35];
const BATIDAS_ARMARIO = [24.0, 24.55, 25.1];
const PASSOS = [12.75, 13.2, 13.65, 14.1, 14.5];
const IMPACTO = 28.05, PRETO = 28.7;

// ----- personagem: caminho no mundo (cm) e ações no tempo
const INICIO = { x: -60, z: 0 }, PORTA_POS = { x: 105, z: 235 };
const ANDAR = 440 / W; // distância de tela usada pelo motor para o ciclo de passos
const ATOR: Ator = { id: 'ele', x: 0, rosto: 'r09-inexpressivo', olhar: 1, escala: 1, estilo: 'chains' };
const A = (t: number, tipo: string, extra: Record<string, unknown> = {}) => ({ t, ator: 'ele', tipo, ...extra }) as unknown as Acao;
const ACOES: Acao[] = [
  A(0.2, 'rosto', { rosto: 'r07-tenso' }),
  A(1.7, 'pose', { pose: 'falando' }),                                          // "Às três da manhã..."
  A(5.75, 'pose', { pose: 'abertos' }), A(5.75, 'rosto', { rosto: 'r09-inexpressivo' }), // "Eu moro sozinho"
  A(8.99, 'pose', { pose: 'encolhido' }), A(8.99, 'rosto', { rosto: 'r03-apavorado' }),  // "enterrado"
  A(10.63, 'pose', { pose: 'parado' }), A(10.63, 'rosto', { rosto: 'r02-abatido' }),     // "Eu mesmo ajudei..."
  A(12.6, 'rosto', { rosto: 'r07-tenso' }), A(12.6, 'andar', { ate: ANDAR, dur: 2.0 }),  // "Fui até a porta"
  A(14.75, 'pose', { pose: 'encolhido' }),                                       // agacha pra olhar o vão
  A(18.36, 'rosto', { rosto: 'r03-apavorado' }),                                 // "Prendi a respiração"
  A(25.75, 'virar'), A(25.75, 'rosto', { rosto: 'r01-chocado' }),               // vira para o armário
  A(IMPACTO, 'susto'),                                                           // "armário."
];

// ----- câmera virtual 3D: planos com avanço lento e cortes secos
type Chave = { t: number; de: [number, number, number]; para: [number, number, number]; ate: number; corte?: boolean; suave?: boolean };
const PLANOS: Chave[] = [
  { t: 0, ate: 12.6, de: [-20, -115, -360], para: [0, -113, -320] },                // geral, avanço lento
  { t: 12.6, ate: 15.0, de: [0, -113, -320], para: [70, -118, -200], suave: true },  // acompanha a caminhada
  { t: 15.0, ate: 18.36, de: [165, -20, 195], para: [164, -19, 210] },              // CORTE: detalhe do vão
  { t: 18.36, ate: 23.9, de: [70, -100, -110], para: [76, -98, -80] },              // CORTE: médio dele agachado
  { t: 23.9, ate: 25.6, de: [-243, -112, -20], para: [-243, -110, 0] },             // CORTE: o armário
  { t: 25.6, ate: PRETO, de: [-60, -118, -160], para: [-55, -116, -135] },          // CORTE: geral, ele e o armário
];
const camEm = (t: number): Cam => {
  const p = [...PLANOS].reverse().find((k) => t >= k.t) ?? PLANOS[0];
  const u = Math.min(1, Math.max(0, (t - p.t) / (p.ate - p.t)));
  const e = p.suave ? Easing.bezier(0.45, 0, 0.3, 1)(u) : u;
  let [x, y, z] = p.de.map((v, i) => v + (p.para[i] - v) * e);
  // tremor de câmera nas batidas do armário e no impacto
  const tremor = [...BATIDAS_ARMARIO, IMPACTO].reduce((s, b) => s + (t >= b && t < b + 0.25 ? (1 - (t - b) / 0.25) : 0), 0);
  x += Math.sin(t * 83) * 3 * tremor; y += Math.cos(t * 71) * 2 * tremor;
  return { x, y, z, focal: 1400, horizonte: 0.42 * H, W, H };
};

const ALTURA_PX_POR_ESCALA = 345; // altura do StickChains (pés à cabeça) com escala 1 em 1080p
const ALTURA_CM = 178;

export const Curto01: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / FPS;
  const cam = camEm(t);
  const e = estadoAtor(ATOR, ACOES, t);
  const u = Math.min(1, Math.max(0, e.x / ANDAR)); // progresso da caminhada
  const mundo = { x: INICIO.x + (PORTA_POS.x - INICIO.x) * u, z: INICIO.z + (PORTA_POS.z - INICIO.z) * u };
  const pe = proj(cam, { x: mundo.x, y: 0, z: mundo.z });
  const escala = (ALTURA_CM * pe.s) / ALTURA_PX_POR_ESCALA;
  const pes = t < 15.2 ? 0 : t < 15.7 ? (t - 15.2) / 0.5 : t < 24.0 ? 1 : 0; // sombra dos pés some quando o armário bate
  const tremorArm = BATIDAS_ARMARIO.reduce((s, b) => s + (t >= b && t < b + 0.3 ? 1 - (t - b) / 0.3 : 0), 0);
  const ator = (
    <>
      <ellipse cx={pe.x} cy={pe.y + 2} rx={30 * pe.s} ry={6 * pe.s} fill="#000" opacity={0.3} />
      <StickChains x={pe.x / W} y={pe.y / H} olhar={e.olhar} dy={e.dy * escala} opacidade={e.opacidade} rosto={e.rosto} escala={escala} angulos={e.angulos} squash={e.squash} largura={W} altura={H} />
    </>
  );
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      {t < PRETO && (
        <>
          <Apartamento cam={cam} pes={pes} tremorArmario={tremorArm} t={t} profundidadeAtor={pe.prof} ator={ator} />
          {/* escuridão da noite e vinheta */}
          <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 55% 60%, rgba(0,0,0,0) 30%, rgba(4,5,12,0.72) 100%), linear-gradient(rgba(4,5,12,0.35), rgba(4,5,12,0) 45%)' }} />
          <Grao />
        </>
      )}
      {/* som: sem música */}
      <Audio src={staticFile('sfx/curto01/ambiente-apto.wav')} volume={(fr) => (fr / FPS < PRETO ? 0.16 : 0)} />
      {VOZ.map((v, i) => (
        <Sequence key={`v${i}`} from={Math.round(v.t * FPS)} durationInFrames={v.ate ? Math.round((v.ate - (v.de ?? 0)) * FPS) : undefined}>
          <Audio src={staticFile(`episodios/CURTO-01/${v.arq}`)} startFrom={Math.round((v.de ?? 0) * FPS)} volume={1} />
        </Sequence>
      ))}
      {BATIDAS_PORTA.map((b) => <Sequence key={`bp${b}`} from={Math.round(b * FPS)}><Audio src={staticFile('sfx/curto01/batida-porta.wav')} volume={0.75} /></Sequence>)}
      {BATIDAS_ARMARIO.map((b) => <Sequence key={`ba${b}`} from={Math.round(b * FPS)}><Audio src={staticFile('sfx/curto01/batida-armario.wav')} volume={0.95} /></Sequence>)}
      {PASSOS.map((b) => <Sequence key={`ps${b}`} from={Math.round(b * FPS)}><Audio src={staticFile('sfx/curto01/passo-madeira.wav')} volume={0.45} /></Sequence>)}
      <Sequence from={Math.round(IMPACTO * FPS)}><Audio src={staticFile('sfx/curto01/impacto.wav')} volume={0.9} /></Sequence>
    </AbsoluteFill>
  );
};
