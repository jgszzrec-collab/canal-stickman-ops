import React from 'react';
import { AbsoluteFill, useCurrentFrame, Audio, staticFile, Easing } from 'remotion';
import { StickChains, type BocaRig } from '../biblioteca/StickChains';
import type { Angulos } from '../biblioteca/Stickman';
import { Quarto, QUARTO, bordaPorta, type EstadoQuarto } from '../biblioteca/cenarios3d/Quarto';
import type { Ator3D } from '../biblioteca/cenarios3d/CasaEspelho';
import { Cam, proj, V3 } from '../biblioteca/cenarios3d/motor3d';
import { Intruso, IntrusoDeitado, MaoPalida, MaoPOV, DedosBorda, type PoseIntruso } from '../biblioteca/Personagens05';
import { Grao } from '../biblioteca/Efeitos';
import DADOS from './curto05-dados.json';

// ---------------------------------------------------------------------------
// CURTO-05 "Coração na mão" — Short 1080x1920, 30 fps, ~58,7 s. Narração ElevenLabs do joao (voz Will).
// Protagonista = stickman com cabeça de trollface (rig de fala: pisca sempre; a boca só mexe na fala dele,
// "Mostra a mão primeiro, mãe."). O homem da faca tem outro visual (moletom com capuz) e a boca dele só mexe
// em "Eles não são seus pais.". Tempos em scripts/som/curto05_mix.py -> curto05-dados.json.
// ---------------------------------------------------------------------------
const W = 1080, H = 1920, FPS = 30;
const L = DADOS.linha;
export const CURTO05_FRAMES = Math.ceil(L.fim * FPS);
const P = (x: number, y: number, z: number): V3 => ({ x, y, z });
const clamp = (u: number) => Math.min(1, Math.max(0, u));
const sm = Easing.bezier(0.45, 0, 0.3, 1);
const rampa = (t: number, a: number, d: number) => sm(clamp((t - a) / d));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerpV = (a: V3, b: V3, k: number) => P(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.z, b.z, k));
const pulsos = (t: number, lista: number[], dur: number) => lista.reduce((s, b) => s + (t >= b && t < b + dur ? 1 - (t - b) / dur : 0), 0);
const C = QUARTO.cama;

// ---------------- câmera que mira um ponto ----------------
const mira = (pos: V3, alvo: V3, focal: number): Cam => {
  const dx = alvo.x - pos.x, dy = alvo.y - pos.y, dz = alvo.z - pos.z;
  return { x: pos.x, y: pos.y, z: pos.z, yaw: Math.atan2(dx, dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), focal, horizonte: 0.5 * H, W, H };
};

// ---------------- onde está cada um ----------------
const KX = -150, KZ = 167, KALT = 118;           // protagonista sentado na cama
const KX2 = -115, KZ2 = 130;                      // depois que põe o pé no chão: na beirada
const kidPos = (t: number) => (t >= L.pe && t < L.manha ? { x: KX2, z: KZ2 } : { x: KX, z: KZ });
const CABECA_KID = (t: number) => { const k = kidPos(t); return P(k.x, C.topo - 0.62 * KALT, k.z); };
const PORTA_ABRE = (t: number) => (t < L.agora ? rampa(t, L.rangeu + 0.05, 1.3) * 0.16 * (1 - rampa(t, L.bateu + 0.3, 0.18)) : 0);
const MAO_PORTA = (t: number) => { const b = bordaPorta(0.16); return P(lerp(206, b.x - 4, rampa(t, L.entrou + 0.1, 0.9)), -96, b.z + 1); };
const ALVO_DEDOS = P(-64, 0, 90);
const TORNOZELO = P(-118, -7, 107);

type Homem = { modo: 'pe'; x: number; z: number; y0: number; pose: PoseIntruso } | { modo: 'deitado'; cab: V3; maoD?: V3; boca: string; luz: number } | { modo: 'fora' };
const homemEm = (t: number, f: number): Homem => {
  const resp = Math.sin(t * 2.2);
  if (t < 1.25) return { modo: 'pe', x: 0, z: 228, y0: -100, pose: { ag: 0.85, faca: 'D', mD: { x: 40, y: 60 }, facaAng: 60, mE: { x: -55, y: 95 } } };
  if (t < 2.0) { const k = rampa(t, 1.25, 0.7); return { modo: 'pe', x: 0, z: lerp(228, 196, k), y0: lerp(-100, 0, k), pose: { ag: lerp(0.85, 0.1, k), faca: 'D', mD: { x: 40, y: 70 }, facaAng: 50, mE: { x: -45, y: 120 } } }; }
  if (t < L.agachou) {
    const aponta = rampa(t, L.mandou, 0.35);
    return { modo: 'pe', x: 10, z: 195, y0: 0, pose: { ag: 0.05 * resp, faca: 'D', mD: { x: lerp(38, -62, aponta), y: lerp(72, 52, aponta) }, facaAng: lerp(35, -80, aponta), mE: { x: -40, y: 138 }, cab: -4 * aponta } };
  }
  if (t < L.enfiou) {
    const k = rampa(t, L.agachou, 0.55);
    const dedo = rampa(t, L.dedo + 0.25, 0.3) * (1 - rampa(t, L.luz - 0.1, 0.3));
    const olhaPorta = rampa(t, L.acendeu + 0.1, 0.3);
    return { modo: 'pe', x: lerp(10, 162, k), z: lerp(195, -78, k), y0: 0, pose: {
      ag: lerp(0, 0.78, k), faca: 'E', mE: { x: -38, y: 84 }, facaAng: -25 + 4 * resp,
      mD: dedo > 0.01 ? { x: lerp(34, 4, dedo), y: lerp(86, -30, dedo) } : { x: 34, y: 86 }, dedo: dedo > 0.6, cab: 14 * olhaPorta, tronco: 2 * resp,
    } };
  }
  if (t < L.cravou) {
    const k = rampa(t, L.enfiou + 0.15, 1.0);
    const fala = t >= DADOS.falas.eles[0] - 0.05 && t <= DADOS.falas.eles[1] + 0.1;
    const segura = t > L.agarrou + 0.45;
    return { modo: 'deitado', cab: lerpV(P(-55, -13, 92), P(-100, -13, 150), k), maoD: segura ? TORNOZELO : undefined, boca: fala ? (DADOS.boca.homem[f] ?? 'X') : 'X', luz: t > L.acendeu ? 0.8 : 0 };
  }
  if (t < L.bateu) {
    const golpe = rampa(t, L.neles - 0.22, 0.16);
    return { modo: 'pe', x: -52, z: 98, y0: 0, pose: { ag: lerp(0.95, 0.8, rampa(t, L.cravou, 0.4)), faca: 'E', mE: { x: lerp(-25, -30, golpe), y: lerp(-70, 150, golpe) }, facaAng: lerp(10, 185, golpe), mD: { x: 45, y: 110 }, tronco: lerp(-4, 14, golpe) } };
  }
  if (t < L.manha) {
    const k = rampa(t, L.bateu, 0.35);
    const empurrao = pulsos(t, [L.segurou + 0.6, L.segurou + 1.05, L.segurou + 1.55, L.segurou + 2.0], 0.3);
    return { modo: 'pe', x: lerp(-52, 186 - 4 * empurrao, k), z: lerp(98, 6, k), y0: 0, pose: { ag: 0.12 + 0.1 * empurrao, faca: 'E', mE: { x: -72, y: 36 }, facaAng: -20, mD: { x: 72, y: 36 }, tronco: 3 * empurrao, cab: -6 + 4 * empurrao } };
  }
  return { modo: 'fora' };
};

// ---------------- piscadas do protagonista ----------------
const SEQ = [2, 4, 4, 4, 3, 1];
const PISCA: number[] = [];
for (let s = 0.9, i = 0; s < 60; s += 2.4 + 1.6 * ((i * 0.618) % 1), i++) PISCA.push(s);
const olhoEm = (f: number, t: number) => {
  if (t >= L.manha && t < L.acordou + 0.35) return 4;                     // dormindo
  if (t >= L.acordou + 0.35 && t < L.acordou + 0.5) return 2;
  for (const s of PISCA) { const i = f - Math.round(s * FPS); if (i >= 0 && i < SEQ.length) return SEQ[i]; }
  return 0;
};

// ---------------- protagonista ----------------
type Pz = { tronco: number; cabeca: number; bE: [number, number]; bD: [number, number]; pE: [number, number]; pD: [number, number] };
const BASE: Pz = { tronco: 0, cabeca: 0, bE: [-22, 30], bD: [22, -30], pE: [-5, 1], pD: [5, -1] };
const kidPose = (t: number): Angulos => {
  let p: Pz = { ...BASE };
  const medo = t > L.homem + 0.5 && t < L.manha ? 1 : 0;
  if (t > L.apertei && t < L.agachou) p = { ...p, bE: [-30, 70], bD: [30, -70] };                         // aperta a mão no peito
  const grita = rampa(t, L.gritar, 0.12) * (1 - rampa(t, L.dedo + 0.2, 0.4));
  if (grita > 0) p = { ...p, tronco: -5 * grita, cabeca: -8 * grita, bE: [-22 - 40 * grita, 30], bD: [22 + 40 * grita, -30] };
  const mostra = rampa(t, L.mostra - 0.1, 0.3) * (1 - rampa(t, L.esticaram, 0.4));
  if (mostra > 0) p = { ...p, bD: [lerp(22, 70, mostra), lerp(-30, 42, mostra)] };
  const tr = medo * Math.sin(t * 52) * 1.2;
  const r = Math.sin(t * 2.6), r2 = Math.sin(t * 1.8 + 1.1);
  return { tronco: p.tronco + 0.8 * r2 + tr * 0.3, cabeca: p.cabeca + 1.4 * r2 + tr, bE: [p.bE[0] + 2 * r, p.bE[1]], bD: [p.bD[0] - 2 * r, p.bD[1]], pE: p.pE, pD: p.pD } as Angulos;
};
const kidAtor = (cam: Cam, t: number, f: number, costas: boolean): Ator3D | null => {
  const k = kidPos(t);
  const y0 = C.topo + 0.365 * KALT;               // pés "dentro" do colchão: o quadril fica na altura da coberta
  const pe = proj(cam, P(k.x, y0, k.z));
  if (pe.prof < 8) return null;
  const escala = (KALT * pe.s) / (345 * (H / 1080));
  const corte = proj(cam, P(k.x, C.topo - 1.5, k.z));
  const fala = t >= DADOS.falas.mostra[0] - 0.05 && t <= DADOS.falas.mostra[1] + 0.1;
  const boca = (fala ? DADOS.boca.protagonista[f] ?? 'X' : 'X') as BocaRig;
  const id = `ck${f}${costas ? 'c' : ''}`;
  const base = proj(cam, P((C.x0 + C.x1) / 2, -42, C.z0)).prof;   // desenhado logo depois da cama (está sentado nela)
  return {
    prof: base - 0.3,
    el: (
      <g>
        <defs><clipPath id={id}><rect x={-W} y={-H} width={3 * W} height={H + corte.y} /></clipPath></defs>
        <g clipPath={`url(#${id})`}>
          <StickChains x={pe.x / W} y={pe.y / H} escala={escala} largura={W} altura={H} angulos={kidPose(t)} costas={costas} rig={costas ? undefined : { olho: olhoEm(f, t), boca }} />
        </g>
      </g>
    ),
  };
};
// perna que desce da cama até o chão (a partir de "Pus o pé no chão") e a mão do homem no tornozelo
const pernaAtores = (cam: Cam, t: number, h: Homem, semBraco = false): Ator3D[] => {
  if (t < L.pe + 0.05 || t >= L.manha) return [];
  const desce = rampa(t, L.pe + 0.1, 0.7);
  const quadril = P(KX2 + 2, C.topo + 2, KZ2 - 6);
  const joelho = P(-117, lerp(-52, -40, desce), lerp(118, 116, desce));
  const peP = lerpV(P(-116, -46, 112), P(-118, -1.5, 107), desce);
  const a = proj(cam, quadril), b = proj(cam, joelho), c = proj(cam, peP);
  if (Math.min(a.prof, b.prof, c.prof) < 8) return [];
  const w = 0.065 * 150 * (KALT * b.s) / 345;
  const out: Ator3D[] = [{ prof: proj(cam, C.z0 > 0 ? P(-117, -20, 112) : quadril).prof, el: <path d={`M${a.x} ${a.y} L${b.x} ${b.y} L${c.x} ${c.y} l${-14 * c.s * 0.35} 0`} stroke="#000" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" fill="none" /> }];
  if (h.modo === 'deitado' && h.maoD && !semBraco) {
    const tremor = t > L.tremia - 0.1 ? Math.sin(t * 61) * 1.2 : 0;
    const ombro = proj(cam, P(h.cab.x + 4, -9, h.cab.z - 12)), m = proj(cam, P(TORNOZELO.x + tremor, TORNOZELO.y, TORNOZELO.z));
    const agarra = rampa(t, L.agarrou + 0.45, 0.12);
    const mx = lerp(ombro.x, m.x, agarra), my = lerp(ombro.y, m.y, agarra);
    out.push({ prof: c.prof - 0.5, el: (
      <g>
        <line x1={ombro.x} y1={ombro.y} x2={mx} y2={my} stroke="#262a33" strokeWidth={6 * m.s} strokeLinecap="round" />
        <circle cx={mx} cy={my} r={3.8 * m.s} fill="#34343a" />
        {agarra > 0.9 && [0, 1, 2, 3].map((i) => <path key={i} d={`M ${mx - 3 * m.s} ${my - (3 - i * 2) * m.s} q ${-5 * m.s} ${-1 * m.s} ${-4 * m.s} ${3 * m.s}`} stroke="#34343a" strokeWidth={2.2 * m.s} fill="none" strokeLinecap="round" />)}
      </g>
    ) });
  }
  return out;
};

const homemAtor = (cam: Cam, t: number, h: Homem, perto = false): Ator3D | null => {
  if (h.modo === 'fora') return null;
  if (h.modo === 'deitado') {
    const c = proj(cam, h.cab);
    if (c.prof < 8) return null;
    const s = (14 * c.s) / 50;      // cabeça ~28 cm
    const escuro = perto ? 0.05 : 0.25 + 0.35 * clamp((h.cab.z - 110) / 40);
    return { prof: c.prof, el: <IntrusoDeitado x={c.x} y={c.y} s={s} boca={h.boca} luz={h.luz} escuro={escuro} maoD={h.maoD ? undefined : undefined} /> };
  }
  const pe = proj(cam, P(h.x, h.y0, h.z));
  if (pe.prof < 8) return null;
  const s = (182 * pe.s) / 345;
  return { prof: pe.prof, el: <Intruso x={pe.x} y={pe.y} s={s} pose={h.pose} /> };
};

// dedos da "mãe" que entram pela fresta e se esticam pelo chão até a cama
const dedosAtores = (cam: Cam, t: number, profHomem: number | null): Ator3D[] => {
  if (t < L.entrou || t >= L.bateu + 0.3) return [];
  const mao = MAO_PORTA(t);
  const estica = rampa(t, L.esticaram + 0.1, 1.9) * (1 - rampa(t, L.neles + 0.12, 0.35));
  const out: Ator3D[] = [];
  const m = proj(cam, mao);
  if (estica > 0.01) {
    const els = [0, 1, 2, 3].map((i) => {
      const alvo = P(ALVO_DEDOS.x + 3 * i, -0.8, ALVO_DEDOS.z - 8 + 5.5 * i);
      const pts = [P(mao.x - 6, mao.y - 4 + i * 2.6, mao.z - 4 + i * 2.5), P(mao.x - 26, -40 + i * 2, mao.z + 2 + i * 3), P(mao.x - 46, -1, mao.z + 8 + i * 4), alvo];
      // percorre a polilinha até a fração "estica" do comprimento
      const segs = pts.slice(1).map((p, k) => Math.hypot(p.x - pts[k].x, p.y - pts[k].y, p.z - pts[k].z));
      const tot = segs.reduce((a, b) => a + b, 0);
      let resta = tot * estica; const vis: V3[] = [pts[0]];
      for (let k = 0; k < segs.length && resta > 0; k++) { const u = Math.min(1, resta / segs[k]); vis.push(lerpV(pts[k], pts[k + 1], u)); resta -= segs[k]; }
      const pr = vis.map((p) => proj(cam, P(p.x, p.y + Math.sin(t * 9 + i + p.x * 0.05) * 0.8, p.z)));
      const w = Math.max(6, 4.2 * pr[pr.length - 1].s);
      const ponta = pr[pr.length - 1];
      return (
        <g key={i}>
          <polyline points={pr.map((q) => `${q.x},${q.y}`).join(' ')} stroke="#d6d1c6" strokeWidth={w} fill="none" strokeLinecap="round" strokeLinejoin="round" style={{ filter: 'drop-shadow(0 0 6px rgba(220,220,200,0.35))' }} />
          {pr.slice(1, -1).map((q, j) => <circle key={j} cx={q.x} cy={q.y} r={w * 0.62} fill="#a9a399" />)}
          <ellipse cx={ponta.x} cy={ponta.y} rx={w * 0.45} ry={w * 0.35} fill="#5d5348" />
        </g>
      );
    });
    out.push({ prof: profHomem !== null ? profHomem + 1 : 7.5, el: <g>{els}</g> });
  }
  // a mão em si, na fresta, de palma para o quarto
  const esc = (2.0 * m.s) / 50 * 10;
  if (m.prof > 8) out.push({ prof: m.prof - 1, el: <MaoPalida x={m.x} y={m.y} ang={-90 + 20 * (1 - rampa(t, L.entrou + 0.3, 0.6))} esc={esc * 0.45} longos={1.15 + 0.4 * estica} tipo="falsa" tremor={t * 3} /> });
  return out;
};

// quatro dedos na borda da porta
const dedosBordaAtor = (cam: Cam, t: number): Ator3D[] => {
  const fim = t >= L.impacto && t < L.impacto + 0.4;
  if (!fim && (t < L.dedos + 0.25 || t >= L.entrou + 0.2)) return [];
  const ab = fim ? 0.16 : PORTA_ABRE(t);
  const b = bordaPorta(ab);
  const q = proj(cam, P(b.x - 0.5, -126, b.z + 0.5));
  if (q.prof < 8) return [];
  const entra = fim ? 1 : rampa(t, L.dedos + 0.3, 0.7);
  return [{ prof: q.prof - 2, el: <DedosBorda x={q.x} y={q.y} esc={q.s * 0.46} entra={entra} longos={1.25} /> }];
};

// ---------------- planos ----------------
type Plano = { t: number; nome: string; de: V3; para: V3; alvo: V3 | ((t: number) => V3); alvo2?: V3; focal: number; flash?: boolean };
const AH = (t: number) => { const h = homemEm(t, Math.round(t * FPS)); return h.modo === 'pe' ? P(h.x, -150 + 70 * (h.pose.ag ?? 0), h.z) : h.modo === 'deitado' ? h.cab : P(0, -100, 0); };
const PL: Plano[] = [
  { t: 0, nome: 'janela-largo', de: P(70, -118, -190), para: P(58, -122, -160), alvo: P(0, -140, 235), focal: 760 },
  { t: L.janela, nome: 'faca-close', de: P(62, -140, 58), para: P(56, -140, 74), alvo: P(12, -138, 195), focal: 900 },
  { t: L.mandou, nome: 'reacao-cama', de: P(-76, -102, 78), para: P(-84, -101, 90), alvo: P(KX, -96, KZ), focal: 880 },
  { t: L.apertei, nome: 'pov-aperta', de: P(KX + 4, -112, KZ - 2), para: P(KX + 4, -110, KZ - 6), alvo: P(-90, -50, 120), focal: 820 },
  { t: L.mae_desenha, nome: 'flash-desenha', de: P(-90, -110, 110), para: P(-94, -110, 116), alvo: P(-170, -80, 200), focal: 700 },
  { t: L.um_minha, nome: 'flash-duas-maos', de: P(-90, -110, 110), para: P(-96, -110, 118), alvo: P(-170, -80, 200), focal: 700 },
  { t: L.agachou, nome: 'costas-porta', de: P(-197, -156, 236), para: P(-194, -154, 232), alvo: P(110, -70, -70), focal: 560 },
  { t: L.com_faca, nome: 'faca-agachado', de: P(90, -92, 20), para: P(100, -92, 8), alvo: P(162, -112, -78), focal: 900 },
  { t: L.gritar, nome: 'gritar-frente', de: P(-84, -100, 100), para: P(-94, -100, 112), alvo: P(KX, -98, KZ), focal: 900 },
  { t: L.dedo, nome: 'dedo-labios', de: P(110, -150, -20), para: P(118, -150, -30), alvo: (t) => P(162, AH(t).y - 6, -78), focal: 1000 },
  { t: L.tres, nome: 'relogio', de: P(-140, -66, 48), para: P(-146, -64, 56), alvo: P(-170, -56, 80), focal: 950 },
  { t: L.luz, nome: 'fresta-acende', de: P(70, -18, 30), para: P(80, -17, 28), alvo: P(200, -12, 5), focal: 720 },
  { t: L.enfiou, nome: 'enfiou-cama', de: P(-10, -34, 30), para: P(-20, -32, 38), alvo: P(-95, -16, 140), focal: 700 },
  { t: L.sombras, nome: 'sombras-fresta', de: P(112, -9, 4), para: P(122, -9, 4), alvo: P(200, -5, 6), focal: 820 },
  { t: L.mamae, nome: 'costas-chamado', de: P(-197, -156, 236), para: P(-192, -152, 228), alvo: P(150, -75, -10), focal: 600 },
  { t: L.pe, nome: 'pe-no-chao', de: P(-36, -46, 46), para: P(-44, -44, 54), alvo: P(-114, -62, 120), focal: 560 },
  { t: L.rangeu, nome: 'porta-range', de: P(-118, -104, 128), para: P(-100, -104, 118), alvo: P(195, -110, 20), focal: 900 },
  { t: L.dedos, nome: 'quatro-dedos', de: P(136, -118, 104), para: P(142, -118, 98), alvo: P(182, -116, 48), focal: 900 },
  { t: L.sussurrou, nome: 'sob-cama', de: P(-80, -11, 112), para: P(-84, -11, 118), alvo: P(-100, -15, 150), focal: 760 },
  { t: L.tremia, nome: 'tornozelo-treme', de: P(-78, -24, 80), para: P(-84, -22, 86), alvo: P(-116, -10, 110), focal: 1050 },
  { t: L.mostra - 0.08, nome: 'mostra-frente', de: P(-46, -100, 88), para: P(-54, -100, 95), alvo: P(KX2, -96, KZ2), focal: 880 },
  { t: L.entrou, nome: 'mao-entra', de: P(120, -104, 24), para: P(128, -102, 30), alvo: P(192, -96, 48), focal: 1000 },
  { t: L.coracao2, nome: 'pov-coracao', de: P(KX2 + 2, -108, KZ2 + 6), para: P(KX2 + 4, -108, KZ2 + 2), alvo: P(190, -95, 45), focal: 800 },
  { t: L.nenhum, nome: 'nenhum-close', de: P(146, -98, 30), para: P(152, -98, 34), alvo: P(186, -94, 48), focal: 900 },
  { t: L.esticaram, nome: 'esticam-largo', de: P(60, -175, -235), para: P(56, -170, -215), alvo: P(30, -25, 70), focal: 640 },
  { t: L.cravou, nome: 'cravou', de: P(-14, -70, 18), para: P(-20, -68, 26), alvo: P(-30, -40, 100), focal: 600 },
  { t: L.bateu, nome: 'bateu-porta', de: P(-70, -112, 70), para: P(-50, -112, 60), alvo: P(195, -100, 5), focal: 720 },
  { t: L.segurou, nome: 'segurou-frente', de: P(84, -124, 4), para: P(94, -122, 5), alvo: P(195, -120, 6), focal: 760 },
  { t: L.manha, nome: 'manha-frente', de: P(-96, -102, 104), para: P(-104, -101, 114), alvo: P(KX, -98, KZ), focal: 980 },
  { t: L.desenhado, nome: 'manha-maos', de: P(-120, -92, 130), para: P(-124, -92, 134), alvo: P(-170, -58, 170), focal: 820 },
  { t: L.agora, nome: 'agora-porta', de: P(-160, -104, 175), para: P(-120, -104, 150), alvo: P(195, -60, 5), focal: 760 },
  { t: L.janela_fechada, nome: 'janela-fechada', de: P(20, -132, 60), para: P(12, -138, 128), alvo: P(0, -150, 240), focal: 820 },
  { t: L.impacto, nome: 'final-dedos', de: P(150, -116, 92), para: P(152, -116, 90), alvo: P(184, -118, 48), focal: 1100 },
];
export const PLANOS_CURTO05 = PL.map((p) => ({ t: p.t, nome: p.nome }));
const FIM = L.fim;
const planoEm = (t: number) => { let i = 0; for (let k = 0; k < PL.length; k++) if (t >= PL[k].t) i = k; return { p: PL[i], fim: i + 1 < PL.length ? PL[i + 1].t : FIM }; };

// ---------------- sobreposições de primeira pessoa / lembrança ----------------
const Coberta: React.FC = () => (
  <g>
    <path d={`M -40 ${H * 0.86} Q ${W * 0.3} ${H * 0.8} ${W * 0.55} ${H * 0.84} T ${W + 40} ${H * 0.82} L ${W + 40} ${H + 40} L -40 ${H + 40} Z`} fill="#2d4a7c" />
    <path d={`M ${W * 0.1} ${H * 0.9} Q ${W * 0.3} ${H * 0.86} ${W * 0.45} ${H * 0.93} M ${W * 0.6} ${H * 0.88} Q ${W * 0.75} ${H * 0.85} ${W * 0.9} ${H * 0.9}`} stroke="#1c3256" strokeWidth={10} fill="none" />
    {[0.18, 0.42, 0.66, 0.9].map((u) => <rect key={u} x={W * u - 40} y={H * 0.84} width={26} height={H * 0.2} fill="#d9b44a" opacity={0.35} />)}
  </g>
);
const sobreposicao = (t: number, plano: string): React.ReactNode => {
  switch (plano) {
    case 'pov-aperta': {
      const abre = rampa(t, L.coracao + 0.05, 0.4);
      const tr = Math.sin(t * 40) * 3;
      return <g><Coberta /><MaoPOV de={{ x: W * 0.85, y: H * 1.15 }} mao={{ x: W * 0.52 + tr, y: H * 0.66 - 40 * abre }} r={135} fechada={1 - abre} coracao={1} /></g>;
    }
    case 'pov-coracao': {
      const tr = Math.sin(t * 47) * 4;
      return <g><Coberta /><MaoPOV de={{ x: W * 0.15, y: H * 1.15 }} mao={{ x: W * 0.36 + tr, y: H * 0.62 }} r={125} coracao={1} /></g>;
    }
    case 'flash-desenha': {
      const u = rampa(t, L.mae_desenha + 0.15, L.um_minha - L.mae_desenha - 0.3);
      const kid = { x: W * 0.42, y: H * 0.6 };
      const a = u * Math.PI * 2, ponta = { x: kid.x + Math.sin(a) * 50, y: kid.y - 10 - Math.cos(a) * 45 };
      return (
        <g>
          <MaoPOV de={{ x: -60, y: H * 1.1 }} mao={kid} r={130} coracao={u} />
          <MaoPalida x={ponta.x + 150} y={ponta.y - 150} ang={-50} esc={5.2} tipo="mae" coracao={1} />
          <line x1={ponta.x} y1={ponta.y} x2={ponta.x + 95} y2={ponta.y - 95} stroke="#1f3fb0" strokeWidth={16} strokeLinecap="round" />
          <line x1={ponta.x} y1={ponta.y} x2={ponta.x + 12} y2={ponta.y - 12} stroke="#ddd" strokeWidth={10} strokeLinecap="round" />
        </g>
      );
    }
    case 'flash-duas-maos': {
      const junta = rampa(t, L.um_minha, 0.5);
      return (
        <g>
          <MaoPOV de={{ x: -60, y: H * 1.1 }} mao={{ x: W * 0.34, y: H * 0.56 }} r={130} coracao={1} />
          <MaoPalida x={lerp(W * 0.9, W * 0.7, junta)} y={H * 0.5} ang={6} esc={5.6} tipo="mae" coracao={rampa(t, L.um_dela - 0.1, 0.2) > 0 ? 1 : 1} />
        </g>
      );
    }
    case 'manha-frente': {
      const k = rampa(t, L.acordou - 0.1, 0.5);
      return k > 0.01 ? <MaoPalida x={lerp(W * 1.15, W * 0.84, k)} y={H * 0.63} ang={-110} esc={4.2} tipo="mae" coracao={1} /> : null;
    }
    case 'manha-maos': {
      return (
        <g>
          <MaoPOV de={{ x: -60, y: H * 1.1 }} mao={{ x: W * 0.33, y: H * 0.6 }} r={125} coracao={1} />
          <MaoPalida x={W * 0.68} y={H * 0.5} ang={-8} esc={5.8} tipo="mae" coracao={1} />
        </g>
      );
    }
  }
  return null;
};

// ---------------- composição ----------------
export const Curto05: React.FC = () => {
  const f = useCurrentFrame();
  let t = f / FPS;
  const { p, fim } = planoEm(t);
  const u = clamp((t - p.t) / (fim - p.t));
  const pos = lerpV(p.de, p.para, sm(u));
  const alvo = typeof p.alvo === 'function' ? p.alvo(t) : p.alvo;
  const choque = 2.4 * pulsos(t, [L.neles - 0.05], 0.45) + 1.6 * pulsos(t, [L.bateu + 0.25], 0.35) + 0.8 * pulsos(t, [L.agarrou + 0.45], 0.3) + 2.0 * pulsos(t, [L.impacto], 0.4)
    + 0.5 * pulsos(t, [L.segurou + 0.6, L.segurou + 1.05, L.segurou + 1.55, L.segurou + 2.0], 0.25);
  const cam0 = mira(pos, alvo, p.focal);
  const cam: Cam = { ...cam0, x: cam0.x + Math.sin(t * 83) * 1.4 * choque, y: cam0.y + Math.cos(t * 71) * 1.2 * choque };

  const flashback = p.nome.startsWith('flash');
  const viewer = t >= L.agora;
  const h: Homem = flashback || viewer ? { modo: 'fora' } : homemEm(t, f);
  const pov = p.nome.startsWith('pov') || flashback || p.nome === 'manha-maos' || p.nome === 'relogio';
  const costas = p.nome.startsWith('costas');
  const atores: Ator3D[] = [];
  if (!pov && !viewer) { const k = kidAtor(cam, t, f, costas); if (k) atores.push(k); }
  const ha = homemAtor(cam, t, h, p.nome === 'sob-cama');
  if (ha) atores.push(ha);
  if (!flashback && !viewer) atores.push(...pernaAtores(cam, t, h, p.nome === 'sob-cama'), ...dedosAtores(cam, t, ha ? ha.prof : null));
  atores.push(...dedosBordaAtor(cam, t));
  const manha = t >= L.manha && t < L.agora ? 1 : 0;
  const estado: EstadoQuarto = flashback
    ? { janelaAberta: false, abajur: 1, relogio: '21:30', luzCorredor: 0 }
    : {
      janelaAberta: !viewer, vento: 1,
      luzCorredor: viewer ? 1 : t > L.acendeu - 0.05 && t < L.apagar + 0.25 ? rampa(t, L.acendeu - 0.05, 0.08) : 0,
      sombras: viewer ? 1 : rampa(t, L.sombras + 0.3, 0.7) * (1 - rampa(t, L.bateu, 0.2)),
      porta: t >= L.impacto ? 0.16 : PORTA_ABRE(t), manha,
      relogio: manha ? '07:12' : viewer ? '03:00' : t < L.tres + 0.55 ? '02:59' : '03:00',
    };
  const cena = <Quarto cam={cam} t={t} {...estado} atores={atores} />;
  let filtro = '';
  if (flashback) filtro = 'sepia(0.55) saturate(1.2) brightness(1.05) blur(1.5px)';
  else if (manha) filtro = 'saturate(1.05) brightness(1.08)';
  else if (viewer) filtro = 'saturate(0.6) contrast(1.1)';
  else if (p.nome.includes('frente') || p.nome.startsWith('reacao') || p.nome.startsWith('gritar')) filtro = 'saturate(0.85)';

  const leg = DADOS.legendas.find((l) => t >= l.t - 0.05 && t < l.ate + 0.12);
  const perigo = /faca|janela|pais|sombras|tornozelo|dedos|nenhum|fechada|cravou|esticaram/i;
  const aberracao = 2 * pulsos(t, [L.impacto], 0.5) + 1.4 * pulsos(t, [L.neles - 0.05], 0.4) + 0.6 * pulsos(t, [L.bateu + 0.25], 0.3);
  const flash = pulsos(t, [L.impacto], 0.25) + 0.8 * pulsos(t, [L.neles - 0.05], 0.12);
  const preto = t > L.impacto + 0.36;
  const abre = clamp(t / 0.2);
  const vinheta = flashback ? 'rgba(40,24,8,0.85)' : manha ? 'rgba(30,20,10,0.55)' : 'rgba(2,3,8,0.82)';
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      {!preto && (
        <AbsoluteFill style={{ opacity: abre, filter: `${filtro}${aberracao > 0.05 ? ` drop-shadow(${6 * aberracao}px 0 0 rgba(255,30,40,0.55)) drop-shadow(${-6 * aberracao}px 0 0 rgba(40,220,255,0.45))` : ''}` || undefined }}>
          {cena}
          <svg width={W} height={H} style={{ position: 'absolute' }}>{sobreposicao(t, p.nome)}</svg>
          <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 46%, rgba(0,0,0,0) 40%, ${vinheta} 100%)` }} />
          {flashback && <AbsoluteFill style={{ background: '#ffb060', opacity: 0.12, mixBlendMode: 'screen' }} />}
          <Grao />
          {flash > 0 && <AbsoluteFill style={{ background: '#fff', opacity: 0.7 * Math.min(1, flash) }} />}
        </AbsoluteFill>
      )}
      {leg && !preto && (
        <AbsoluteFill style={{ justifyContent: 'flex-start', alignItems: 'center', paddingTop: H * 0.72 }}>
          <div style={{ fontFamily: 'Inter, Arial, sans-serif', fontWeight: 900, fontSize: 76, lineHeight: 1.05, textAlign: 'center', maxWidth: W * 0.86, color: '#f2efe8', WebkitTextStroke: '10px #000', paintOrder: 'stroke fill', letterSpacing: -1 }}>
            {leg.texto.split(' ').map((w, i) => <span key={i} style={{ color: perigo.test(w) ? '#ff3346' : undefined }}>{w.toUpperCase()}{' '}</span>)}
          </div>
        </AbsoluteFill>
      )}
      <Audio src={staticFile('episodios/CURTO-05/mix.wav')} />
    </AbsoluteFill>
  );
};

// ---------------- thumbnail (protagonista obrigatório) ----------------
export const Curto05Thumb: React.FC = () => {
  const t = L.esticaram + 1.7, f = Math.round(t * FPS);
  const cam = mira(P(10, -62, 20), P(-110, -48, 140), 560);
  const h: Homem = { modo: 'deitado', cab: P(-80, -13, 132), boca: 'X', luz: 1 };
  const atores: Ator3D[] = [];
  const k = kidAtor(cam, L.tremia + 0.5, Math.round((L.tremia + 0.5) * FPS), false);
  if (k) atores.push(k);
  const ha = homemAtor(cam, t, h, true); if (ha) atores.push(ha);
  atores.push(...dedosAtores(cam, t, ha ? ha.prof : null));
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill style={{ filter: 'saturate(0.9) contrast(1.1)' }}>
        <Quarto cam={cam} t={t} janelaAberta luzCorredor={1} sombras={1} porta={0.16} relogio="03:00" atores={atores} />
        <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 45% 50%, rgba(0,0,0,0) 38%, rgba(2,3,8,0.85) 100%)' }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ justifyContent: 'flex-start', alignItems: 'center', paddingTop: H * 0.06 }}>
        <div style={{ fontFamily: 'Inter, Arial, sans-serif', fontWeight: 900, fontSize: 132, lineHeight: 1.0, textAlign: 'center', maxWidth: W * 0.9, color: '#f2efe8', WebkitTextStroke: '14px #000', paintOrder: 'stroke fill', letterSpacing: -2 }}>
          MOSTRA A <span style={{ color: '#ff3346' }}>MÃO</span>, MÃE.
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
