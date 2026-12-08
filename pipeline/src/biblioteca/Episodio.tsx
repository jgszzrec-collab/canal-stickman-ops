import React from 'react';
import { AbsoluteFill, Sequence, useCurrentFrame, useVideoConfig, interpolate } from 'remotion';
import { CATALOGO_CENARIOS, CenarioId } from './Cenarios';
import { Stickman, Pose, Expressao } from './Stickman';
import { Vinheta, Grao, Flicker, Legenda } from './Efeitos';
import { FPS } from './tema';

export type Personagem = { id: string; pose: Pose; expressao: Expressao; x: number; escala?: number; cor?: string };
export type Cena = {
  id: string; texto: string; cenario: CenarioId; personagens: Personagem[];
  camera?: { tipo: 'zoom-lento' | 'tremor'; de: number; para: number };
  efeitos?: Array<'vinheta' | 'grao' | 'flicker'>;
  duracao?: number; // segundos; vem dos timestamps da voz. Sem voz: 2,5 palavras/s
};
export type Storyboard = { episodio: string; cenas: Cena[] };

export const duracaoCena = (c: Cena) =>
  Math.round((c.duracao ?? c.texto.split(/\s+/).length / 2.5 + 0.6) * FPS);
export const duracaoTotal = (sb: Storyboard) => sb.cenas.reduce((t, c) => t + duracaoCena(c), 0);

const CenaView: React.FC<{ cena: Cena; frames: number; vertical: boolean }> = ({ cena, frames, vertical }) => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const cam = cena.camera ?? { tipo: 'zoom-lento', de: 1, para: 1.08 };
  const zoom = interpolate(f, [0, frames], [cam.de, cam.para], { extrapolateRight: 'clamp' });
  const tremor = cam.tipo === 'tremor' ? Math.sin(f * 1.7) * 6 : 0;
  const Cenario = CATALOGO_CENARIOS[cena.cenario];
  const fade = interpolate(f, [0, 8, frames - 8, frames], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  // Cenário sempre desenhado em 16:9. No vertical, recorta a faixa que contém os personagens.
  const W = 1920, H = 1080;
  const xs = cena.personagens.map((p) => p.x);
  const minX = xs.length ? Math.min(...xs) : 0.5, maxX = xs.length ? Math.max(...xs) : 0.5;
  const frac = Math.min(1, Math.max(0.5, maxX - minX + 0.26)); // fração da largura visível
  const escalaV = vertical ? width / (W * frac) : width / W;
  const centro = Math.min(1 - frac / 2, Math.max(frac / 2, (minX + maxX) / 2));
  const offsetX = vertical ? width / 2 - centro * W * escalaV : 0;
  const offsetY = vertical ? height * 0.62 - H * escalaV * 0.6 : 0;
  return (
    <AbsoluteFill style={{ opacity: fade, backgroundColor: 'black' }}>
      <AbsoluteFill style={{ transform: `scale(${zoom}) translate(${tremor}px, ${tremor / 2}px)`, transformOrigin: vertical ? '50% 62%' : '40% 60%' }}>
        <svg width={W * escalaV} height={H * escalaV} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: offsetX, top: offsetY }}>
          <Cenario largura={W} altura={H} />
          {cena.personagens.map((p) => (
            <Stickman key={p.id} pose={p.pose} expressao={p.expressao} x={p.x} escala={p.escala} cor={p.cor} largura={W} altura={H} />
          ))}
        </svg>
      </AbsoluteFill>
      {cena.efeitos?.includes('flicker') && <Flicker />}
      {cena.efeitos?.includes('grao') && <Grao />}
      {cena.efeitos?.includes('vinheta') && <Vinheta />}
      <Legenda texto={cena.texto} vertical={vertical} />
    </AbsoluteFill>
  );
};

export const Episodio: React.FC<{ storyboard: Storyboard; vertical?: boolean }> = ({ storyboard, vertical = false }) => {
  let inicio = 0;
  return (
    <AbsoluteFill style={{ backgroundColor: 'black' }}>
      {storyboard.cenas.map((c) => {
        const d = duracaoCena(c);
        const el = (
          <Sequence key={c.id} from={inicio} durationInFrames={d}>
            <CenaView cena={c} frames={d} vertical={vertical} />
          </Sequence>
        );
        inicio += d;
        return el;
      })}
    </AbsoluteFill>
  );
};
