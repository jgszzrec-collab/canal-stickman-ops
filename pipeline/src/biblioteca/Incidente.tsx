import React from 'react';
import { AbsoluteFill, Sequence, Audio, staticFile, useCurrentFrame, useVideoConfig, interpolate, random } from 'remotion';
import { CATALOGO_CENARIOS, CenarioId } from './Cenarios';
import { Stickman, Rosto, Pose, Expressao } from './Stickman';
import { Vinheta, Grao } from './Efeitos';
import { cores, FPS } from './tema';
import banco from './rostos.json';

const ROSTOS = (banco as { rostos: Record<string, { arquivo: string }> }).rostos;

// ---------- Formato "incidente": cartela de título, fases que escalam, final corrompido ----------

export type PersonagemInc = { id: string; pose: Pose; expressao: Expressao; x: number; escala?: number; cor?: string; corrupcao?: number; rosto?: string };
export type Fase = {
  fase: number;
  legenda: string;
  corrupcao: number; // 0..1, controla distorção da cena inteira
  cenario?: CenarioId;
  personagens?: PersonagemInc[];
  closeUp?: { cor?: string; rosto?: string }; // rosto ocupando a tela (desenhado ou do Banco de Rostos)
  duracao: number; // segundos
};
export type IncidenteSB = { episodio: string; titulo: string; data: string; fases: Fase[]; final: string; trilha?: string };

const fonteSerif = 'DejaVu Serif, Georgia, "Times New Roman", serif';
const fonteMono = 'DejaVu Sans Mono, "Courier New", monospace';

export const duracaoIncidente = (sb: IncidenteSB) =>
  Math.round((3.5 + sb.fases.reduce((t, f) => t + f.duracao, 0) + 3.5) * FPS);

// Ruído de TV tomando a tela
export const Estatica: React.FC<{ opacidade: number }> = ({ opacidade }) => {
  const f = useCurrentFrame();
  if (opacidade <= 0) return null;
  return (
    <AbsoluteFill style={{ opacity: opacidade, background: '#777' }}>
      <svg width="100%" height="100%">
        <filter id={`est${f}`}><feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="1" seed={f} /><feColorMatrix type="saturate" values="0" /></filter>
        <rect width="100%" height="100%" filter={`url(#est${f})`} />
      </svg>
    </AbsoluteFill>
  );
};

export const Scanlines: React.FC<{ forca: number }> = ({ forca }) => (
  <AbsoluteFill style={{ opacity: 0.15 + 0.35 * forca, backgroundImage: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.6) 0px, rgba(0,0,0,0.6) 2px, transparent 2px, transparent 5px)' }} />
);

// Separação RGB + saltos horizontais, cresce com a corrupção
export const Glitch: React.FC<{ c: number; children: React.ReactNode }> = ({ c, children }) => {
  const f = useCurrentFrame();
  const d = c * 10 * (0.5 + random(`gd${f}`));
  const salto = random(`gs${f}`) < c * 0.25 ? (random(`gx${f}`) - 0.5) * 80 * c : 0;
  const inverte = c >= 0.95 && random(`gi${Math.floor(f / 3)}`) < 0.18;
  return (
    <AbsoluteFill style={{
      transform: `translateX(${salto}px)`,
      filter: `${c > 0.15 ? `drop-shadow(${d}px 0 0 rgba(255,0,40,0.75)) drop-shadow(${-d}px 0 0 rgba(0,220,255,0.6))` : ''} ${inverte ? 'invert(1)' : ''} contrast(${1 + 0.4 * c}) saturate(${1 - 0.5 * c})`,
    }}>
      {children}
    </AbsoluteFill>
  );
};

const CartelaTitulo: React.FC<{ titulo: string; data: string }> = ({ titulo, data }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [0, 15, 90, 105], [0, 1, 1, 0], { extrapolateRight: 'clamp' });
  const { width } = useVideoConfig();
  const v = width < 1200;
  return (
    <AbsoluteFill style={{ background: 'black', justifyContent: 'center', alignItems: 'center', opacity: o }}>
      <div style={{ fontFamily: fonteSerif, color: 'white', fontSize: v ? 72 : 86, textAlign: 'center', padding: '0 60px' }}>
        O incidente <br />"{titulo}"
      </div>
      <div style={{ fontFamily: fonteMono, color: '#9a9a9a', fontSize: v ? 34 : 30, marginTop: 30, letterSpacing: 4 }}>{data}</div>
    </AbsoluteFill>
  );
};

const CenaFase: React.FC<{ fase: Fase }> = ({ fase }) => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const v = width < height;
  const c = fase.corrupcao;
  const frames = Math.round(fase.duracao * FPS);
  const boxW = v ? width : width * 0.62;
  const boxH = boxW * (9 / 16) * (v ? 1.25 : 1);
  const zoom = interpolate(f, [0, frames], [1, 1.06 + 0.25 * c]);
  const Cenario = fase.cenario ? CATALOGO_CENARIOS[fase.cenario] : null;
  const escuro = 0.25 + 0.5 * c; // cena vai ficando mais escura
  return (
    <AbsoluteFill style={{ background: 'black', alignItems: 'center' }}>
      <div style={{ fontFamily: fonteMono, color: c > 0.7 ? cores.perigo : '#8c8c8c', fontSize: v ? 40 : 30, letterSpacing: 8, marginTop: v ? 260 : 60 }}>
        FASE {fase.fase}
      </div>
      <div style={{ position: 'relative', width: boxW, height: boxH, marginTop: v ? 60 : 30, overflow: 'hidden', border: v ? 'none' : '2px solid #222' }}>
        <Glitch c={c}>
          <AbsoluteFill style={{ transform: `scale(${zoom})`, transformOrigin: '50% 55%' }}>
            {fase.closeUp ? (
              <svg width={boxW} height={boxH} viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
                <rect width="1600" height="900" fill="#050507" />
                {fase.closeUp.rosto && ROSTOS[fase.closeUp.rosto] ? (
                  <image href={staticFile(`rostos/${ROSTOS[fase.closeUp.rosto].arquivo}`)} x={800 - 420} y={70 + Math.sin(f / 9) * 6} width={840} height={760} preserveAspectRatio="xMidYMid meet" />
                ) : (
                  <>
                    <circle cx="800" cy={430 + Math.sin(f / 9) * 6} r="300" fill={cores.fundo} stroke={fase.closeUp.cor ?? cores.traco} strokeWidth="22" />
                    <Rosto cx={800} cy={430 + Math.sin(f / 9) * 6} r={300} cor={fase.closeUp.cor ?? cores.traco} expressao="neutro" c={c} f={f} traco={4} />
                  </>
                )}
              </svg>
            ) : (
              <svg width={boxW} height={boxH} viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
                {Cenario && <Cenario largura={1920} altura={1080} />}
                {fase.personagens?.map((p) => (
                  <Stickman key={p.id} pose={p.pose} expressao={p.expressao} x={p.x} escala={p.escala} cor={p.cor} corrupcao={p.corrupcao ?? 0} rosto={p.rosto} largura={1920} altura={1080} />
                ))}
              </svg>
            )}
          </AbsoluteFill>
          {!fase.closeUp && <AbsoluteFill style={{ background: 'black', opacity: escuro * 0.35 }} />}
          <Scanlines forca={c} />
          <Grao />
          <Vinheta />
        </Glitch>
        <Estatica opacidade={interpolate(f, [0, 5], [0.9, 0], { extrapolateRight: 'clamp' }) + (random(`ef${f}`) < 0.06 * c ? 0.5 : 0)} />
      </div>
      <div style={{
        fontFamily: fonteSerif, color: 'white', fontSize: v ? 58 : 44, textAlign: 'center', marginTop: v ? 70 : 36,
        padding: '0 70px', lineHeight: 1.3, opacity: interpolate(f, [6, 16], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }),
        transform: c > 0.7 ? `translateX(${(random(`lx${f}`) - 0.5) * 6 * c}px)` : undefined,
      }}>
        {fase.legenda}
      </div>
    </AbsoluteFill>
  );
};

const CartelaFinal: React.FC<{ texto: string }> = ({ texto }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: 'black', justifyContent: 'center', alignItems: 'center' }}>
      <Estatica opacidade={interpolate(f, [0, 20], [1, 0], { extrapolateRight: 'clamp' })} />
      <div style={{ fontFamily: fonteMono, color: cores.perigo, fontSize: 46, letterSpacing: 6, opacity: f > 20 && Math.floor(f / 8) % 2 === 0 ? 1 : f > 20 ? 0.35 : 0 }}>
        {texto}
      </div>
    </AbsoluteFill>
  );
};

export const Incidente: React.FC<{ storyboard: IncidenteSB }> = ({ storyboard: sb }) => {
  let t = Math.round(3.5 * FPS);
  const total = duracaoIncidente(sb);
  return (
    <AbsoluteFill style={{ background: 'black' }}>
      {sb.trilha && <Audio src={staticFile(sb.trilha)} />}
      <Sequence durationInFrames={t}><CartelaTitulo titulo={sb.titulo} data={sb.data} /></Sequence>
      {sb.fases.map((fase) => {
        const d = Math.round(fase.duracao * FPS);
        const el = <Sequence key={fase.fase} from={t} durationInFrames={d}><CenaFase fase={fase} /></Sequence>;
        t += d;
        return el;
      })}
      <Sequence from={t} durationInFrames={total - t}><CartelaFinal texto={sb.final} /></Sequence>
    </AbsoluteFill>
  );
};
