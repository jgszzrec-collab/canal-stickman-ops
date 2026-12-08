import React from 'react';
import { AbsoluteFill, Sequence, Audio, staticFile, useCurrentFrame, useVideoConfig, interpolate, Easing, random } from 'remotion';
import { CATALOGO_CENARIOS, CenarioId } from './Cenarios';
import { Stickman, Pose, Angulos, angulosDaPose, misturar } from './Stickman';
import { StickChains, angulosChains } from './StickChains';
import { Vinheta, Grao, Flicker } from './Efeitos';
import { Estatica, Scanlines, Glitch } from './Incidente';
import { FPS } from './tema';

// ---------------------------------------------------------------------------
// Motor de cenas v2: atores com ações no tempo + câmera com planos e cortes.
// Uma cena é descrita em JSON (ver CATALOGO.md, seção "Motor v2").
// ---------------------------------------------------------------------------

export type Ator = { id: string; x: number; rosto?: string; cor?: string; escala?: number; olhar?: 1 | -1; pose?: Pose; visivel?: boolean; corrupcao?: number; estilo?: 'chains' };

export type Acao =
  | { t: number; ator: string; tipo: 'andar' | 'correr' | 'rastejar'; ate: number; dur: number }
  | { t: number; ator: string; tipo: 'virar' }
  | { t: number; ator: string; tipo: 'olhar'; lado: 1 | -1 }
  | { t: number; ator: string; tipo: 'pose'; pose: Pose }
  | { t: number; ator: string; tipo: 'rosto'; rosto: string }
  | { t: number; ator: string; tipo: 'susto' } // pulo para trás + pose de susto
  | { t: number; ator: string; tipo: 'aparecer' | 'sumir' } // com piscada de luz
  | { t: number; ator: string; tipo: 'corrupcao'; valor: number }
  | { t: number; ator: string; tipo: 'dancar' | 'comemorar'; dur: number }
  | { t: number; ator: string; tipo: 'pular'; altura?: number; ate?: number; dur?: number };

export type Plano = 'geral' | 'conjunto' | 'medio' | 'close' | 'detalhe';
export type Camera = {
  t: number;
  plano: Plano;
  alvo?: string; // id do ator; sem alvo = centro da cena (ou x)
  x?: number; // foco manual 0..1
  corte?: boolean; // true = corte seco; false = movimento suave até o novo enquadramento
  transicao?: number; // segundos do movimento suave (padrão 0.8)
  holandes?: number; // inclinação em graus (dutch angle)
  tremor?: number; // 0..1 câmera na mão
  zoom?: number; // multiplica o zoom do plano (ex.: 1.12 para um avanço lento)
  y?: number; // foco vertical manual 0..1 no plano geral
  linear?: boolean; // movimento constante até esta chave (avanço lento contínuo, sem aceleração)
  altura?: 'olho' | 'baixa' | 'alta'; // baixa = de baixo para cima (ameaça), alta = de cima (vulnerável)
};
export type Legenda = { t: number; ate: number; texto: string };
export type Som = { t: number; arquivo: string; volume?: number };

export type CenaV2 = {
  id: string;
  tipo?: 'cena' | 'cartela';
  duracao: number;
  cenario?: CenarioId;
  atores?: Ator[];
  acoes?: Acao[];
  camera?: Camera[];
  legendas?: Legenda[];
  sons?: Som[];
  efeitos?: Array<'vinheta' | 'grao' | 'flicker' | 'scanlines' | 'estatica-entrada'>;
  glitch?: number; // 0..1
  texto?: string; // para cartela
};
export type EpisodioV2 = { episodio: string; cenas: CenaV2[]; trilha?: string; volumeTrilha?: number };

const W = 1920, H = 1080, CHAO = 0.82;
const ZOOM: Record<Plano, number> = { geral: 1, conjunto: 1.35, medio: 1.9, close: 3.1, detalhe: 4.6 };
// Altura (fração da tela) do ponto de foco para cada plano: close mira a cabeça, médio o peito
const FOCO_Y: Record<Plano, number> = { geral: 0.5, conjunto: 0.6, medio: 0.62, close: 0.5, detalhe: 0.5 };
const suave = Easing.bezier(0.45, 0, 0.2, 1);

type EstadoAtor = { x: number; pose: Pose; olhar: 1 | -1; rosto?: string; dy: number; opacidade: number; corrupcao: number; angulos: Angulos; squash: number };

const PASSADA = { andar: 230, correr: 360, rastejar: 140 }; // px do cenário por ciclo completo (sem patinar)
const poseDoMov = { andar: 'andando', correr: 'correndo', rastejar: 'agachado' } as const;
const tempoMistura = (de: Pose, para: Pose) => (para === 'susto' ? 0.07 : (de === 'andando' && para === 'correndo') || (de === 'correndo' && para === 'andando') ? 0.18 : 0.28);
const ss = (u: number) => { const k = Math.max(0, Math.min(1, u)); return k * k * (3 - 2 * k); };

// Calcula onde cada ator está e o que faz no instante t (segundos), com mistura suave entre poses
export const estadoAtor = (ator: Ator, acoes: Acao[], t: number): EstadoAtor => {
  const minhas = acoes.filter((a) => a.ator === ator.id && a.t <= t).sort((a, b) => a.t - b.t);
  const esc = ator.escala ?? 1;
  let x = ator.x, olhar: 1 | -1 = ator.olhar ?? 1, rosto = ator.rosto;
  let dy = 0, squash = 0, opacidade = ator.visivel === false ? 0 : 1, corrupcao = ator.corrupcao ?? 0, fase = 0;
  // histórico de poses: [instante, pose]
  const poses: Array<[number, Pose]> = [[-99, ator.pose ?? 'parado']];
  const setPose = (tt: number, p: Pose) => { if (poses[poses.length - 1][1] !== p) poses.push([tt, p]); };
  for (const a of minhas) {
    switch (a.tipo) {
      case 'andar': case 'correr': case 'rastejar': {
        const fim = a.t + a.dur;
        const u = Math.min(1, (t - a.t) / a.dur);
        const de = x;
        // corrida: arranque rápido e freada curta; caminhada: acelera e desacelera
        const e = a.tipo === 'correr' ? Easing.bezier(0.3, 0, 0.3, 1)(u) : Easing.bezier(0.42, 0, 0.58, 1)(u);
        x = de + (a.ate - de) * e;
        fase += (2 * Math.PI * Math.abs(x - de) * W) / (PASSADA[a.tipo] * esc);
        olhar = a.ate >= de ? 1 : -1;
        setPose(a.t, poseDoMov[a.tipo]);
        if (t >= fim) setPose(fim, 'parado');
        break;
      }
      case 'virar': olhar = (olhar === 1 ? -1 : 1); break;
      case 'olhar': olhar = a.lado; break;
      case 'pose': setPose(a.t, a.pose); break;
      case 'rosto': rosto = a.rosto; break;
      case 'corrupcao': corrupcao = a.valor; break;
      case 'susto': {
        const u = (t - a.t) / 0.5;
        const recuo = 0.035 * ss(u * 1.6);
        if (u < 1) dy = -Math.sin(Math.min(1, u) * Math.PI) * 80;
        x -= olhar * recuo;
        setPose(a.t, 'susto');
        break;
      }
      case 'dancar': case 'comemorar': {
        setPose(a.t, a.tipo === 'dancar' ? 'dancando' : 'comemorando');
        if (t >= a.t + a.dur) setPose(a.t + a.dur, 'parado');
        break;
      }
      case 'pular': {
        // antecipação (agacha), voo em arco, pouso com achatamento
        const dur = a.dur ?? 0.75, h = a.altura ?? 220, prep = 0.14, pouso = 0.22;
        const de = x;
        if (t < a.t + prep) { setPose(a.t, 'pouso'); squash = ss((t - a.t) / prep) * 0.6; }
        else if (t < a.t + prep + dur) {
          const u = (t - a.t - prep) / dur;
          setPose(a.t + prep, 'pulando');
          dy = -4 * h * u * (1 - u);
          if (a.ate !== undefined) { x = de + (a.ate - de) * u; olhar = a.ate >= de ? 1 : -1; }
        } else {
          if (a.ate !== undefined) x = a.ate;
          const u = (t - a.t - prep - dur) / pouso;
          setPose(a.t + prep + dur, u < 1 ? 'pouso' : 'parado');
          if (u >= 1) setPose(a.t + prep + dur + pouso, 'parado');
          squash = u < 1 ? Math.sin(Math.max(0, u) * Math.PI) * 0.8 : 0;
        }
        break;
      }
      case 'aparecer': case 'sumir': {
        const u = (t - a.t) / 0.5;
        const pisca = u < 1 ? (Math.floor(u * 8) % 2 === 0 ? 1 : 0) : 1;
        opacidade = a.tipo === 'aparecer' ? (u < 1 ? pisca : 1) : (u < 1 ? pisca : 0);
        break;
      }
    }
  }
  const [t1, p1] = poses[poses.length - 1];
  const p0 = poses.length > 1 ? poses[poses.length - 2][1] : p1;
  // estilo chains: troca seca de desenho (sem intermediários), como na referência
  const angulos = ator.estilo === 'chains'
    ? angulosChains(p0, p1, t, t1, poses.length > 1 ? poses[poses.length - 2][0] : 0, fase)
    : misturar(angulosDaPose(p0, fase, t), angulosDaPose(p1, fase, t), ss((t - t1) / tempoMistura(p0, p1)));
  return { x, pose: p1, olhar, rosto, dy, opacidade, corrupcao, angulos, squash };
};

type EstadoCam = { zoom: number; fx: number; fy: number; rot: number; tremor: number };

const camAlvo = (c: Camera, atores: Ator[], acoes: Acao[], t: number): EstadoCam => {
  let fx = c.x ?? 0.5, cabeca = 0.27;
  if (c.alvo) {
    const a = atores.find((z) => z.id === c.alvo);
    if (a) {
      const e = estadoAtor(a, acoes, t);
      fx = e.x;
      const baixa = e.pose === 'agachado' || e.pose === 'encolhido';
      cabeca = (baixa ? 0.15 : 0.27) * (a.escala ?? 1) - e.dy / H;
    }
  }
  let fy = c.plano === 'geral' ? (c.y ?? 0.5) : CHAO - (1 - FOCO_Y[c.plano]) * 0.55 * (c.plano === 'close' || c.plano === 'detalhe' ? 0.62 : 0.5);
  if (c.plano === 'close' || c.plano === 'detalhe') fy = CHAO - cabeca; // mira a cabeça real do ator (agachado, pulando)
  if (c.altura === 'baixa') fy += 0.08;
  if (c.altura === 'alta') fy -= 0.06;
  return { zoom: ZOOM[c.plano] * (c.zoom ?? 1), fx, fy, rot: c.holandes ?? 0, tremor: c.tremor ?? 0 };
};

// Estado da câmera no tempo t, com cortes secos ou movimento suave entre planos
const estadoCamera = (cams: Camera[], atores: Ator[], acoes: Acao[], t: number): EstadoCam => {
  const lista = cams.length ? [...cams].sort((a, b) => a.t - b.t) : [{ t: 0, plano: 'geral' as Plano }];
  let i = 0;
  for (let k = 0; k < lista.length; k++) if (lista[k].t <= t) i = k;
  const atual = camAlvo(lista[i], atores, acoes, t);
  if (i === 0 || lista[i].corte) return atual;
  const dur = lista[i].transicao ?? 0.8;
  const u = Math.min(1, (t - lista[i].t) / dur);
  if (u >= 1) return atual;
  const antes = camAlvo(lista[i - 1], atores, acoes, t);
  const e = lista[i].linear ? u : suave(u);
  const mix = (a: number, b: number) => a + (b - a) * e;
  return { zoom: mix(antes.zoom, atual.zoom), fx: mix(antes.fx, atual.fx), fy: mix(antes.fy, atual.fy), rot: mix(antes.rot, atual.rot), tremor: mix(antes.tremor, atual.tremor) };
};

const fonteSerif = 'DejaVu Serif, Georgia, serif';

const CenaView: React.FC<{ cena: CenaV2 }> = ({ cena }) => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const t = f / FPS;
  const vertical = height > width;
  if (cena.tipo === 'cartela') {
    const o = interpolate(f, [0, 6, cena.duracao * FPS - 6, cena.duracao * FPS], [0, 1, 1, 0], { extrapolateRight: 'clamp' });
    return (
      <AbsoluteFill style={{ background: 'black', justifyContent: 'center', alignItems: 'center' }}>
        <div style={{ opacity: o, color: '#ddd', fontFamily: fonteSerif, fontSize: vertical ? 70 : 64, letterSpacing: 2 }}>{cena.texto}</div>
        <Grao />
      </AbsoluteFill>
    );
  }
  const atores = cena.atores ?? [], acoes = cena.acoes ?? [];
  const cam = estadoCamera(cena.camera ?? [], atores, acoes, t);
  // Escala base: cobre a tela inteira (no vertical recorta as laterais)
  const base = Math.max(width / W, height / H);
  const z = base * cam.zoom;
  // Não deixar a câmera mostrar fora do cenário
  const fxPx = Math.min(W - width / (2 * z), Math.max(width / (2 * z), cam.fx * W));
  const fyPx = Math.min(H - height / (2 * z), Math.max(height / (2 * z), cam.fy * H));
  const tx = cam.tremor ? (Math.sin(f * 0.9) * 0.6 + (random(`tx${f}`) - 0.5)) * 10 * cam.tremor : 0;
  const ty = cam.tremor ? (Math.cos(f * 1.3) * 0.6 + (random(`ty${f}`) - 0.5)) * 8 * cam.tremor : 0;
  const Cenario = cena.cenario ? CATALOGO_CENARIOS[cena.cenario] : null;
  const leg = (cena.legendas ?? []).find((l) => t >= l.t && t < l.ate);
  const conteudo = (
    <AbsoluteFill style={{ background: 'black', overflow: 'hidden' }}>
      <div style={{
        position: 'absolute', left: 0, top: 0, width: W, height: H, transformOrigin: '0 0',
        transform: `translate(${width / 2 + tx}px, ${height / 2 + ty}px) rotate(${cam.rot}deg) scale(${z}) translate(${-fxPx}px, ${-fyPx}px)`,
      }}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
          {Cenario && <Cenario largura={W} altura={H} />}
          {atores.map((a) => {
            const e = estadoAtor(a, acoes, t);
            return (
              a.estilo === 'chains' ? (
                <StickChains key={a.id} x={e.x} olhar={e.olhar} dy={e.dy} opacidade={e.opacidade} rosto={e.rosto} escala={a.escala} angulos={e.angulos} squash={e.squash} largura={W} altura={H} />
              ) : <Stickman key={a.id} x={e.x} pose={e.pose} olhar={e.olhar} dy={e.dy} opacidade={e.opacidade}
                rosto={e.rosto} cor={a.cor ?? '#111111'} escala={a.escala} corrupcao={e.corrupcao} angulos={e.angulos} squash={e.squash} cartoon largura={W} altura={H} />
            );
          })}
        </svg>
      </div>
      {cena.efeitos?.includes('flicker') && <Flicker />}
      {cena.efeitos?.includes('scanlines') && <Scanlines forca={cena.glitch ?? 0.3} />}
      {cena.efeitos?.includes('grao') && <Grao />}
      {cena.efeitos?.includes('vinheta') && <Vinheta />}
    </AbsoluteFill>
  );
  return (
    <AbsoluteFill>
      {cena.glitch ? <Glitch c={cena.glitch}>{conteudo}</Glitch> : conteudo}
      {cena.efeitos?.includes('estatica-entrada') && <Estatica opacidade={interpolate(f, [0, 6], [0.9, 0], { extrapolateRight: 'clamp' })} />}
      {leg && (
        <AbsoluteFill style={vertical ? { justifyContent: 'flex-start', alignItems: 'center', paddingTop: 330 } : { justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 64 }}>
          <div style={{
            color: 'white', fontFamily: fonteSerif, fontSize: vertical ? 60 : 46, textAlign: 'center', maxWidth: '84%', lineHeight: 1.25,
            textShadow: '0 0 14px black, 0 3px 0 black',
            opacity: interpolate(t - leg.t, [0, 0.15], [0, 1], { extrapolateRight: 'clamp' }),
          }}>{leg.texto}</div>
        </AbsoluteFill>
      )}
      {(cena.sons ?? []).map((s, i) => (
        <Sequence key={i} from={Math.round(s.t * FPS)}><Audio src={staticFile(s.arquivo)} volume={s.volume ?? 1} /></Sequence>
      ))}
      <Passos cena={cena} />
    </AbsoluteFill>
  );
};

// Passos automáticos: um som a cada meio ciclo de caminhada/corrida
const Passos: React.FC<{ cena: CenaV2 }> = ({ cena }) => {
  const passos: number[] = [];
  for (const a of cena.acoes ?? []) {
    if (a.tipo !== 'andar' && a.tipo !== 'correr') continue;
    const intervalo = a.tipo === 'correr' ? (2.5 * Math.PI) / FPS : (4 * Math.PI) / FPS;
    for (let s = a.t; s < a.t + a.dur; s += intervalo) passos.push(s);
  }
  return <>{passos.map((s, i) => (
    <Sequence key={i} from={Math.round(s * FPS)} durationInFrames={10}><Audio src={staticFile('sfx/passo.mp3')} volume={0.55} /></Sequence>
  ))}</>;
};

export const duracaoEpisodioV2 = (ep: EpisodioV2) => Math.round(ep.cenas.reduce((t, c) => t + c.duracao, 0) * FPS);

export const EpisodioV2View: React.FC<{ ep: EpisodioV2 }> = ({ ep }) => {
  let ini = 0;
  return (
    <AbsoluteFill style={{ background: 'black' }}>
      {ep.trilha && <Audio src={staticFile(ep.trilha)} volume={ep.volumeTrilha ?? 0.6} />}
      {ep.cenas.map((c) => {
        const d = Math.round(c.duracao * FPS);
        const el = <Sequence key={c.id} from={ini} durationInFrames={d}><CenaView cena={c} /></Sequence>;
        ini += d;
        return el;
      })}
    </AbsoluteFill>
  );
};
