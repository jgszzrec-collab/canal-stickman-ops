import React from 'react';
import { AbsoluteFill, useCurrentFrame, Audio, staticFile, Easing } from 'remotion';
import { StickChains } from '../biblioteca/StickChains';
import { estadoAtor, type Ator, type Acao } from '../biblioteca/Motor';
import { ApartamentoNoite } from '../biblioteca/cenarios3d/ApartamentoNoite';
import { Corredor } from '../biblioteca/cenarios3d/Corredor';
import { Cam, proj } from '../biblioteca/cenarios3d/motor3d';
import { Grao } from '../biblioteca/Efeitos';
import DADOS from './curto01v2-dados.json';

// ---------------------------------------------------------------------------
// CURTO-01 v2 "Três batidas" — Short 1080x1920, 30 fps, ~30 s, em loop.
// Correções da auditoria (estudos/qualidade/CURTO-01-auditoria.md):
// gancho visual no vão da porta, armário entreaberto desde o 1º plano, voz em estágios,
// cenário escuro com luz motivada, POV do olho mágico, plano rente ao chão, ombro,
// som em camadas (scripts/som/curto01v2_mix.py), susto com tremor, aberração e congelamento.
// ---------------------------------------------------------------------------
const W = 1080, H = 1920, FPS = 30;
const L = DADOS.linha;
const V = L.voz as Record<string, number>;
export const CURTO01V2_FRAMES = Math.ceil(L.fim * FPS);

type Plano = { t: number; cena: 'ap' | 'corredor'; de: number[]; para: number[]; suave?: boolean };
// [x, y, z, yaw, pitch]
const PLANOS: Plano[] = [
  { t: 0, cena: 'ap', de: [150, -12, 150, 0, 0], para: [150, -11, 192, 0, 0] },                    // gancho: vão da porta, rente ao chão
  { t: 7.35, cena: 'ap', de: [-30, -150, -430, 0, 0.1], para: [-20, -146, -375, 0, 0.1] },          // sala: espaço negativo, armário entreaberto ao fundo
  { t: V['3'] - 0.08, cena: 'ap', de: [232, -160, 205, 0, 0], para: [230, -158, 224, 0, 0] },       // a chave reserva e a foto
  { t: V['4'] - 0.1, cena: 'ap', de: [40, -125, -30, 0, 0.02], para: [46, -124, -8, 0, 0.02] },     // ele na porta
  { t: V['4'] + 0.95, cena: 'corredor', de: [0], para: [1] },                                         // POV olho mágico
  { t: V['5'] - 0.03, cena: 'ap', de: [170, -11, 160, 0, 0], para: [170, -10, 202, 0, 0] },         // rente ao chão: sombra continua
  { t: V['6'] - 0.1, cena: 'ap', de: [250, -135, 30, -0.92, 0.03], para: [236, -133, 64, -1.0, 0.03] }, // ombro: o armário rangendo atrás
  { t: V['7'] - 0.06, cena: 'ap', de: [-262, -112, 100, 0, 0], para: [-262, -110, 160, 0, 0] },     // avanço lento na fresta do armário
];
const FIM = L.fim;
const BATIDAS = [...L.batidas_porta, ...L.batidas_armario];

const ATOR: Ator = { id: 'ele', x: 0, rosto: 'r07-tenso', olhar: 1, escala: 1, estilo: 'chains' };
const A = (t: number, tipo: string, extra: Record<string, unknown> = {}) => ({ t, ator: 'ele', tipo, ...extra }) as unknown as Acao;
const CAMINHO = { de: { x: 20, z: 60 }, ate: { x: 75, z: 262 }, t0: V['3'], dur: 3.2 };
const ANDAR = 300 / W;
const ACOES: Acao[] = [
  A(V['2'] + 3.1, 'rosto', { rosto: 'r08-triste' }), A(V['2'] + 3.1, 'pose', { pose: 'cobrindo' }),     // "morreu no domingo": se abraça
  A(CAMINHO.t0, 'rosto', { rosto: 'r07-tenso' }), A(CAMINHO.t0, 'andar', { ate: ANDAR, dur: CAMINHO.dur }),
  A(V['5'] + 1.6, 'rosto', { rosto: 'r03-apavorado' }),
  A(L.rangido_armario + 0.15, 'rosto', { rosto: 'r01-chocado' }),                                     // ouve o rangido
  A(L.rangido_armario + 0.85, 'virar'),                                                                // hesita, depois vira
  A(L.rangido_armario + 1.2, 'pose', { pose: 'encolhido' }), A(L.rangido_armario + 1.4, 'rosto', { rosto: 'r03-apavorado' }),
];

const sm = Easing.bezier(0.45, 0, 0.3, 1);
const planoEm = (t: number) => { let i = 0; for (let k = 0; k < PLANOS.length; k++) if (t >= PLANOS[k].t) i = k; return { p: PLANOS[i], fim: i + 1 < PLANOS.length ? PLANOS[i + 1].t : FIM }; };
const pulsos = (t: number, lista: number[], dur: number) => lista.reduce((s, b) => s + (t >= b && t < b + dur ? 1 - (t - b) / dur : 0), 0);

export const Curto01v2: React.FC = () => {
  const f = useCurrentFrame();
  let t = f / FPS;
  // congelamento de 3 quadros no impacto
  if (t >= L.impacto && t < L.impacto + 0.1) t = L.impacto;
  const { p, fim } = planoEm(t);
  const u = Math.min(1, Math.max(0, (t - p.t) / (fim - p.t)));
  const e = p.suave ? sm(u) : u;
  const v = p.de.map((d, i) => d + ((p.para[i] ?? d) - d) * e);
  const choque = pulsos(t, BATIDAS, 0.22) + 2 * pulsos(t, [L.impacto], 0.35);
  const cam: Cam = { x: v[0] + Math.sin(t * 83) * 1.6 * choque, y: v[1] + Math.cos(t * 71) * 1.2 * choque, z: v[2], yaw: v[3] ?? 0, pitch: v[4] ?? 0, focal: 1250, horizonte: 0.45 * H, W, H };

  // personagem
  const est = estadoAtor(ATOR, ACOES, t);
  const k = Math.min(1, Math.max(0, est.x / ANDAR));
  const mundo = { x: CAMINHO.de.x + (CAMINHO.ate.x - CAMINHO.de.x) * k, z: CAMINHO.de.z + (CAMINHO.ate.z - CAMINHO.de.z) * k };
  const pe = proj(cam, { x: mundo.x, y: 0, z: mundo.z });
  const escala = (178 * pe.s) / (345 * (H / 1080));
  const medo = t > V['5'] ? 1 : t > V['2'] + 3 ? 0.4 : 0;
  const tremor = Math.sin(t * 61) * 1.4 * medo * pe.s * 0.3;
  const ator = (
    <g>
      <ellipse cx={pe.x} cy={pe.y + 1} rx={24 * pe.s} ry={5 * pe.s} fill="#000" opacity={0.45} />
      <StickChains x={(pe.x + tremor) / W} y={pe.y / H} olhar={est.olhar} dy={est.dy * escala} opacidade={est.opacidade} rosto={est.rosto} escala={escala} angulos={est.angulos} squash={est.squash} largura={W} altura={H} />
    </g>
  );
  // sombra projetada pelo luar (vem da direita): deitada no chão, para a esquerda e para o fundo
  const sombra = (
    <g opacity={0.33} style={{ filter: 'blur(3px)' }} transform={`translate(${pe.x} ${pe.y}) skewX(52) scale(1 0.26) translate(${-pe.x} ${-pe.y})`}>
      <StickChains x={pe.x / W} y={pe.y / H} olhar={est.olhar} dy={0} opacidade={1} escala={escala} angulos={est.angulos} squash={0} largura={W} altura={H} cor="#000" />
    </g>
  );
  const pes = 1;
  const abaixado = Math.min(1, Math.max(0, (t - (V['1'] + 5.0)) / 0.7));
  const portaArm = 12 + 22 * sm(Math.min(1, Math.max(0, (t - L.rangido_armario) / 1.6)));
  const tremorArm = pulsos(t, L.batidas_armario, 0.3) + 0.4 * pulsos(t, [L.rangido_plantado], 1.0);
  const balanco = t < V['3'] ? 1.5 : 6;

  // legenda (até 3 palavras), palavras de perigo em vermelho
  const leg = DADOS.legendas.find((l) => t >= l.t - 0.05 && t < l.ate + 0.12);
  const perigo = /armário|dentro|sombra|morreu|vazio|abaixando/i;

  const aberracao = 2 * pulsos(t, [L.impacto], 0.5) + 0.6 * pulsos(t, L.batidas_armario, 0.2);
  const exposicao = 1 - 0.35 * pulsos(t, [L.impacto], 0.12);
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <AbsoluteFill style={{ filter: `brightness(${exposicao})${aberracao > 0.05 ? ` drop-shadow(${6 * aberracao}px 0 0 rgba(255,30,40,0.55)) drop-shadow(${-6 * aberracao}px 0 0 rgba(40,220,255,0.45))` : ''}` }}>
        {p.cena === 'corredor'
          ? <Corredor W={W} H={H} t={t} deriva={u} />
          : <ApartamentoNoite cam={cam} t={t} pes={pes} abaixado={abaixado} portaArmario={portaArm} tremorArmario={tremorArm} balancoChave={balanco} ator={ator} sombraAtor={pe.prof > 25 ? sombra : null} profAtor={pe.prof} />}
        <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 52%, rgba(0,0,0,0) 38%, rgba(2,3,8,0.78) 100%)' }} />
        <Grao />
      </AbsoluteFill>
      {leg && (
        <AbsoluteFill style={{ justifyContent: 'flex-start', alignItems: 'center', paddingTop: H * 0.68 }}>
          <div style={{ fontFamily: 'Inter, Arial, sans-serif', fontWeight: 900, fontSize: 76, lineHeight: 1.05, textAlign: 'center', maxWidth: W * 0.86, color: '#f2efe8', WebkitTextStroke: '10px #000', paintOrder: 'stroke fill', letterSpacing: -1 }}>
            {leg.texto.split(' ').map((w, i) => <span key={i} style={{ color: perigo.test(w) ? '#ff3346' : undefined }}>{w}{' '}</span>)}
          </div>
        </AbsoluteFill>
      )}
      <Audio src={staticFile('episodios/CURTO-01-v2/mix.wav')} />
    </AbsoluteFill>
  );
};
