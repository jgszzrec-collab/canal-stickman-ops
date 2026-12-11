import React from 'react';
import { AbsoluteFill, useCurrentFrame, Audio, staticFile } from 'remotion';
import { StickChains } from '../biblioteca/StickChains';
import { estadoAtor, type Ator, type Acao } from '../biblioteca/Motor';
import { PostoNoite, POSTO } from '../biblioteca/cenarios3d/PostoNoite';
import { Cam, proj } from '../biblioteca/cenarios3d/motor3d';
import { Grao } from '../biblioteca/Efeitos';
import DADOS from './ep001-dados.json';

// ---------------------------------------------------------------------------
// EP001 "Posto 24h — Regra 4". Short 1080x1920, 30 fps, 20 a 28 s, em loop.
// Regras: gancho em 2,5 s com texto na tela; nenhum plano acima de 2 s; close na maioria;
// último quadro = primeiro quadro (papel no balcão) e a última frase emenda na primeira.
// Os planos começam em palavras da narração (tempos em ep001-dados.json, gerado por scripts/som/ep001_mix.py).
// ---------------------------------------------------------------------------
const W = 1080, H = 1920, FPS = 30;
const L = DADOS.linha;
const PAL = DADOS.palavras as Record<string, { p: string; t: number }[]>;
const w = (seq: number, i: number) => PAL[String(seq)][Math.min(i, PAL[String(seq)].length - 1)].t;
const V = (seq: number) => (L.voz as Record<string, number>)[String(seq)];
export const EP001SHORT_FRAMES = Math.round(L.fim * FPS);

type Modo = 'normal' | 'cctv';
type Plano = { t: number; de: number[]; para: number[]; modo?: Modo; ator?: boolean; foco?: string };
const PI = Math.PI;
// câmeras: [x, y, z, yaw, pitch]
const PAPEL: number[] = [-46, -148, -126, 0, 1.5];
const PLANOS: Plano[] = [
  { t: 0, de: PAPEL, para: [-46, -144, -126, 0, 1.5] },                                     // 1 papel: "Regra quatro"
  { t: w(1, 2) - 0.05, de: [175, -150, -70, 0, 0.02], para: [175, -150, -20, 0, 0.02] },    // 2 pela vitrine: bomba 3 vermelha, faróis chegando
  { t: V(2) - 0.05, de: [178, -218, -330, PI, 0], para: [178, -218, -300, PI, 0] },          // 3 relógio 03:00
  { t: w(2, 3) - 0.05, de: [-330, -35, 380, 0.42, -0.05], para: [-300, -35, 410, 0.42, -0.05] }, // 4 rente ao chão: o carro para na bomba 3
  { t: w(2, 8) - 0.05, de: [640, -70, 470, -0.38, 0], para: [628, -70, 500, -0.38, 0] },    // 5 escape: motor ligado
  { t: w(2, 11) - 0.05, de: [250, -112, 470, 0, 0], para: [250, -112, 540, 0, 0] },          // 6 janela: banco vazio
  { t: w(2, 14) + 0.15, de: [-75, -150, -40, PI, 0.03], para: [-75, -150, -15, PI, 0.03], ator: true }, // 7 reação
  { t: V(3) - 0.05, de: [40, -105, 800, 0.45, 0.05], para: [55, -105, 825, 0.45, 0.05] },   // 8 o bico sai do gancho
  { t: w(3, 3) - 0.05, de: [95, -85, 860, 0.9, -0.15], para: [100, -85, 872, 0.9, -0.15] }, // 8b o bico, de baixo
  { t: w(3, 6) - 0.05, de: [160, -137, 850, 0, 0], para: [160, -137, 862, 0, 0] },          // 9 visor correndo
  { t: V(4) - 0.05, de: [-380, -285, -5, 0.38, 0.42], para: [-375, -285, 5, 0.38, 0.42], modo: 'cctv' }, // 10 CCTV geral
  { t: w(4, 5) - 0.05, de: [265, -112, 520, 0, 0], para: [265, -112, 555, 0, 0], modo: 'cctv' },          // 11 CCTV: uniforme
  { t: w(4, 9) - 0.05, de: [272, -95, 600, 0, 0.05], para: [272, -95, 622, 0, 0.05], modo: 'cctv' },     // 12 CCTV: crachá
  { t: w(4, 12) + 0.25, de: [-75, -140, -60, PI, 0.12], para: [-75, -138, -40, PI, 0.12], ator: true }, // 13 ele olha o peito: sem crachá
  { t: V(5) - 0.05, de: [-40, -215, -150, 0, 1.3], para: [-42, -190, -150, 0, 1.36] },     // 14 balcão: papel novo aparece
  { t: w(5, 5) - 0.05, de: [-46, -152, -126, 0, 1.5], para: PAPEL },                        // 15 a letra (= plano 1, loop)
];
const planoEm = (t: number) => { let i = 0; for (let k = 0; k < PLANOS.length; k++) if (t >= PLANOS[k].t) i = k; return { i, p: PLANOS[i], fim: i + 1 < PLANOS.length ? PLANOS[i + 1].t : L.fim }; };

// frentista (o "eu"), atrás do balcão
const EU: Ator = { id: 'eu', x: 0, rosto: 'r07-tenso', olhar: 1, escala: 1, estilo: 'chains' };
const A = (t: number, tipo: string, extra: Record<string, unknown> = {}) => ({ t, ator: 'eu', tipo, ...extra }) as unknown as Acao;
const ACOES: Acao[] = [
  A(w(2, 14), 'rosto', { rosto: 'r03-apavorado' }), A(w(2, 14) + 0.3, 'pose', { pose: 'encolhido' }),
  A(w(4, 12), 'rosto', { rosto: 'r01-chocado' }), A(w(4, 12) + 0.5, 'pose', { pose: 'cobrindo' }),
];
const POS_EU = { x: -75, z: -215 };

const pulsos = (t: number, lista: number[], dur: number) => lista.reduce((s, b) => s + (t >= b && t < b + dur ? 1 - (t - b) / dur : 0), 0);
const ss = (u: number) => { const k = Math.max(0, Math.min(1, u)); return k * k * (3 - 2 * k); };

export const Ep001Short: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / FPS;
  const { i, p, fim } = planoEm(t);
  const u = Math.min(1, Math.max(0, (t - p.t) / Math.max(0.01, fim - p.t)));
  const v = p.de.map((d, k) => d + ((p.para[k] ?? d) - d) * u);
  const choque = 1.5 * pulsos(t, [L.impacto], 0.4) + 0.6 * pulsos(t, [V(4)], 0.25);
  const mao = 0.9; // câmera na mão: micro-movimento sempre
  const cam: Cam = {
    x: v[0] + Math.sin(t * 1.7) * mao + Math.sin(t * 83) * 1.4 * choque, y: v[1] + Math.cos(t * 1.3) * mao * 0.7 + Math.cos(t * 71) * choque,
    z: v[2], yaw: (v[3] ?? 0) + Math.sin(t * 0.9) * 0.003, pitch: v[4] ?? 0, focal: 1150, horizonte: 0.5 * H, W, H,
  };
  const cctv = p.modo === 'cctv';

  // estado do mundo
  const carro = ss((t - L.carro[0]) / (L.carro[1] - L.carro[0]));
  const bico = ss((t - L.bico[0]) / (L.bico[1] - L.bico[0]));
  const litros = t < L.bico[1] ? 0 : Math.min(999.99, (t - L.bico[1]) * 23.7);
  const papelNovo = t < V(2) ? 1 : t < L.papel ? 0 : ss((t - L.papel) / 0.6);

  // frentista
  const est = estadoAtor(EU, ACOES, t);
  const pe = proj(cam, { x: POS_EU.x, y: 0, z: POS_EU.z });
  const esc = (176 * pe.s) / (345 * (H / 1080));
  const tremor = t > w(2, 14) ? Math.sin(t * 61) * 1.6 * pe.s * 0.3 : 0;
  const frentista = p.ator && pe.prof > 20 ? (
    <g>
      <StickChains x={(pe.x + tremor) / W} y={pe.y / H} olhar={est.olhar} dy={est.dy * esc} opacidade={1} rosto={est.rosto} escala={esc} angulos={est.angulos} squash={est.squash} largura={W} altura={H} />
    </g>
  ) : null;
  // o motorista que só a câmera vê: de uniforme e com o crachá
  const mp = proj(cam, { x: 268, y: 0, z: POSTO.carro.z0 + 70 });
  const mesc = (132 * mp.s) / (345 * (H / 1080));
  const cabeca = proj(cam, { x: 268, y: -92, z: POSTO.carro.z0 + 70 });
  const motorista = (
    <g>
      <StickChains x={mp.x / W} y={(mp.y + 0.0) / H} olhar={1} dy={0} opacidade={1} rosto="r09-inexpressivo" escala={mesc} angulos={estadoAtor({ ...EU, id: 'm', pose: 'parado' }, [], t).angulos} squash={0} largura={W} altura={H} />
      <g transform={`translate(${cabeca.x + 7 * cabeca.s} ${cabeca.y + 12 * cabeca.s})`}>
        <rect x={0} y={0} width={13 * cabeca.s} height={8 * cabeca.s} fill="#f0ede4" stroke="#222" strokeWidth={0.4 * cabeca.s} />
        <rect x={0} y={0} width={13 * cabeca.s} height={2.2 * cabeca.s} fill="#9c1b28" />
        <rect x={1.2 * cabeca.s} y={3.2 * cabeca.s} width={3 * cabeca.s} height={3.8 * cabeca.s} fill="#555" />
        <rect x={5.2 * cabeca.s} y={3.6 * cabeca.s} width={6.5 * cabeca.s} height={0.9 * cabeca.s} fill="#333" />
        <rect x={5.2 * cabeca.s} y={5.4 * cabeca.s} width={4.5 * cabeca.s} height={0.9 * cabeca.s} fill="#333" />
      </g>
    </g>
  );

  // legenda (até 3 palavras), perigo em vermelho; no gancho, a regra fica grande na tela desde o quadro 0
  const leg = DADOS.legendas.find((l) => t >= l.t - 0.05 && t < l.ate + 0.12);
  const perigo = /bomba|três|ninguém|sozinho|crachá|minha|letra|volante/i;
  const gancho = t < V(2) - 0.05;
  const aberracao = 1.5 * pulsos(t, [L.impacto], 0.5) + 0.8 * pulsos(t, [V(4)], 0.2);
  const exposicao = 1 - 0.3 * pulsos(t, [L.impacto], 0.12);
  const hora = new Date(Date.UTC(2026, 0, 1, 3, 0, 41 + Math.floor(t))).toISOString().slice(11, 19);
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <AbsoluteFill style={{ filter: `${cctv ? 'grayscale(1) contrast(1.35) brightness(1.25)' : ''} brightness(${exposicao})${aberracao > 0.05 ? ` drop-shadow(${6 * aberracao}px 0 0 rgba(255,30,40,0.55)) drop-shadow(${-6 * aberracao}px 0 0 rgba(40,220,255,0.45))` : ''}` }}>
        <PostoNoite cam={cam} t={t} carro={carro} bico={bico} litros={litros} fantasma={cctv} papelNovo={papelNovo} frentista={frentista} profFrentista={pe.prof} motoristaNode={motorista} />
        <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 40%, rgba(2,3,8,0.8) 100%)' }} />
        <Grao />
      </AbsoluteFill>
      {cctv && (
        <AbsoluteFill>
          <AbsoluteFill style={{ background: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.22) 0 2px, rgba(0,0,0,0) 2px 5px)' }} />
          <div style={{ position: 'absolute', top: H * 0.1, left: 60, fontFamily: "'DejaVu Sans Mono', monospace", fontSize: 44, color: '#e8e8e8', textShadow: '0 0 6px #000' }}>
            <span style={{ color: '#ff3346' }}>{Math.floor(t * 2) % 2 ? '●' : '○'} REC</span>  CAM 03
          </div>
          <div style={{ position: 'absolute', top: H * 0.1 + 60, left: 60, fontFamily: "'DejaVu Sans Mono', monospace", fontSize: 40, color: '#e8e8e8', textShadow: '0 0 6px #000' }}>BOMBA 3  {hora}</div>
        </AbsoluteFill>
      )}
      {gancho && (
        <AbsoluteFill style={{ justifyContent: 'flex-start', alignItems: 'center', paddingTop: H * 0.13 }}>
          <div style={{ fontFamily: 'Inter, Arial, sans-serif', fontWeight: 900, fontSize: 70, lineHeight: 1.05, textAlign: 'center', color: '#f2efe8', WebkitTextStroke: '9px #000', paintOrder: 'stroke fill', maxWidth: W * 0.8 }}>
            REGRA 4: <span style={{ color: '#ff3346' }}>NUNCA ABASTEÇA A BOMBA 3</span>
          </div>
        </AbsoluteFill>
      )}
      {leg && !gancho && (
        <AbsoluteFill style={{ justifyContent: 'flex-start', alignItems: 'center', paddingTop: H * 0.6 }}>
          <div style={{ fontFamily: 'Inter, Arial, sans-serif', fontWeight: 900, fontSize: 78, lineHeight: 1.05, textAlign: 'center', maxWidth: W * 0.8, color: '#f2efe8', WebkitTextStroke: '10px #000', paintOrder: 'stroke fill', letterSpacing: -1 }}>
            {leg.texto.split(' ').map((x, k) => <span key={k} style={{ color: perigo.test(x) ? '#ff3346' : undefined }}>{x}{' '}</span>)}
          </div>
        </AbsoluteFill>
      )}
      <div style={{ position: 'absolute', top: H * 0.085, right: W * 0.14, fontFamily: "'DejaVu Sans Mono', monospace", fontSize: 34, color: '#cfcac0', opacity: cctv || gancho ? 0 : 0.8 }}>REGRA 4/7</div>
      <Audio src={staticFile('episodios/EP001/mix.wav')} />
      {/* índice do plano, só para depuração: */}
      {false && <div style={{ position: 'absolute', top: 10, left: 10, color: '#0f0', fontSize: 30 }}>{i}</div>}
    </AbsoluteFill>
  );
};
