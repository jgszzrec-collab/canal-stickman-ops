import React from 'react';
import { AbsoluteFill, useCurrentFrame, Audio, staticFile, Easing } from 'remotion';
import { StickChains, type BocaRig } from '../biblioteca/StickChains';
import type { Angulos } from '../biblioteca/Stickman';
import { Banheiro, type Ator3D } from '../biblioteca/cenarios3d/CasaEspelho';
import { Cam, proj, V3 } from '../biblioteca/cenarios3d/motor3d';
import { Grao } from '../biblioteca/Efeitos';
import DADOS from './teste-fala-dados.json';

// ---------------------------------------------------------------------------
// TESTE-FALA — ~10 s (9,67 s), 1080x1920, 30 fps. Teste do rig de fala do protagonista:
// ele pisca e fala de verdade (boca sincronizada com a voz, nada tampando a boca).
// Voz: trecho do CURTO-04 (scripts/som/teste_fala_mix.py); bocas por quadro em
// teste-fala-dados.json (scripts/rig/labios.py, Rhubarb Lip Sync + volume).
// Cenário: banheiro do CURTO-04, câmera do lado do espelho olhando pra ele.
// ---------------------------------------------------------------------------
const W = 1080, H = 1920, FPS = 30;
export const TESTE_FALA_FRAMES = DADOS.quadros;
const P = (x: number, y: number, z: number): V3 => ({ x, y, z });
const clamp = (u: number) => Math.min(1, Math.max(0, u));
const sm = Easing.bezier(0.45, 0, 0.3, 1);
const rampa = (t: number, a: number, d: number) => sm(clamp((t - a) / d));
const XR = -12, ZR = -150;          // onde ele está: no meio do banheiro, de frente pro espelho (pra câmera).
// A câmera fica sempre entre ele e a pia (z < -54): nada do cenário passa na frente dele.
const PAL = DADOS.palavras;
const tp = (w: string, n = 0) => PAL.filter((p) => p.w.toLowerCase().startsWith(w.toLowerCase()))[n].t;

// ---------------- piscadas ----------------
// cada piscada: fecha em 2 quadros, segura 2, abre em 3 (olho 0 -> 2 -> 4 4 -> 3 -> 1 -> 0)
const PISCA = [0.06, 2.55, tp('Minha') - 0.1, 6.15, tp('olha') + 0.02, tp('É') - 0.08, 9.45];
const SEQ = [2, 4, 4, 4, 3, 1];
const olhoEm = (f: number) => {
  for (const s of PISCA) {
    const i = f - Math.round(s * FPS);
    if (i >= 0 && i < SEQ.length) return SEQ[i];
  }
  return 0;
};

// ---------------- gestos e cabeça ----------------
const vol = (f: number) => DADOS.vol[Math.max(0, Math.min(DADOS.quadros - 1, f))] ?? 0;
const volSuave = (f: number) => { let s = 0, n = 0; for (let k = -4; k <= 4; k++) { s += vol(f + k); n++; } return s / n; };
type Pz = { tronco: number; cabeca: number; bE: [number, number]; bD: [number, number]; pE: [number, number]; pD: [number, number] };
const BASE: Pz = { tronco: 0, cabeca: 0, bE: [-17, 6], bD: [17, -6], pE: [-5, 1], pD: [5, -1] };
// gestos de fala: mãos na altura do peito, sempre abaixo do queixo (nunca na frente do rosto)
const GESTOS: { t: number; p: Partial<Pz> }[] = [
  { t: 0, p: {} },
  { t: tp('escovava') - 0.1, p: { bD: [38, 78], bE: [-20, 8] } },                 // mão explica
  { t: tp('reflexo') - 0.1, p: { bD: [52, 70], bE: [-30, -40] } },                 // as duas mãos abrem
  { t: tp('escovar') + 0.25, p: { bD: [26, 30], bE: [-22, 8] } },
  { t: tp('avó') - 0.05, p: { bE: [-40, -70], bD: [20, -6] } },                    // lembra da avó
  { t: tp('parar') - 0.05, p: { bE: [-44, -78], bD: [44, 78] } },                  // "parar": mãos abertas, firme
  { t: tp('não') - 0.05, p: { bD: [46, 96], bE: [-18, 6] } },                      // dedo pra cima ("não")
  { t: tp('É') - 0.05, p: { bD: [20, -4], bE: [-17, 6] } },                         // braços caem, sério
];
const lerpPz = (a: Pz, b: Pz, k: number): Pz => {
  const l = (x: number, y: number) => x + (y - x) * k;
  const l2 = (x: [number, number], y: [number, number]): [number, number] => [l(x[0], y[0]), l(x[1], y[1])];
  return { tronco: l(a.tronco, b.tronco), cabeca: l(a.cabeca, b.cabeca), bE: l2(a.bE, b.bE), bD: l2(a.bD, b.bD), pE: l2(a.pE, b.pE), pD: l2(a.pD, b.pD) };
};
const poseEm = (t: number, f: number): Angulos => {
  let p = BASE;
  for (let i = 1; i < GESTOS.length; i++) {
    const g = { ...BASE, ...GESTOS[i].p } as Pz;
    p = lerpPz(p, g, rampa(t, GESTOS[i].t, 0.22));
  }
  // cabeça acompanha a fala: acena nos picos de volume, inclina um pouco em cada frase
  const v = volSuave(f), dv = volSuave(f) - volSuave(f - 3);
  const aceno = 5 * Math.max(0, dv) + 2.2 * v;
  const r = Math.sin(t * 2.6), r2 = Math.sin(t * 1.7 + 1.1);
  const inclina = t < tp('Minha') ? -3 : t < tp('não') ? 4 : t < tp('É') ? -2 : 1.5;
  return {
    tronco: p.tronco + 0.8 * r2 + 0.8 * v,
    cabeca: p.cabeca + inclina + aceno * Math.sin(t * 9) * 0.6 + 1.2 * r2,
    bE: [p.bE[0] + 2 * r, p.bE[1] + 3 * v * Math.sin(t * 7)], bD: [p.bD[0] + 2 * r + 6 * v * Math.sin(t * 6.3), p.bD[1] - 2 * r],
    pE: p.pE, pD: p.pD,
  } as Angulos;
};

// ---------------- planos (edição) ----------------
// [x, y, z, yaw, pitch]; câmera do lado do espelho (z perto de 0) olhando pra trás (yaw = PI)
type Plano = { t: number; de: number[]; para: number[]; focal: number; nome: string; holandes?: number };
const PL: Plano[] = [
  { t: 0, nome: 'medio', de: [XR + 6, -146, -61, Math.PI, 0.0], para: [XR + 4, -147, -69, Math.PI, 0.0], focal: 760 },
  { t: tp('Minha') - 0.06, nome: 'close', de: [XR + 2, -146, -77, Math.PI, 0.0], para: [XR + 1, -146, -85, Math.PI, 0.0], focal: 760 },
  { t: tp('não') - 0.03, nome: 'super-close', de: [XR - 3, -150, -86, Math.PI, 0.0], para: [XR - 3, -150, -91, Math.PI, 0.0], focal: 760 },
  { t: tp('É') - 0.06, nome: 'medio-holandes', de: [XR + 10, -144, -69, Math.PI, 0.02], para: [XR + 10, -145, -77, Math.PI, 0.02], focal: 760, holandes: -5 },
];
export const PLANOS_TESTE_FALA = PL.map((p) => ({ t: p.t, nome: p.nome }));
const planoEm = (t: number) => { let i = 0; for (let k = 0; k < PL.length; k++) if (t >= PL[k].t) i = k; return { p: PL[i], fim: i + 1 < PL.length ? PL[i + 1].t : TESTE_FALA_FRAMES / FPS }; };

const figura = (cam: Cam, ang: Angulos, olho: number, boca: BocaRig): Ator3D => {
  const pe = proj(cam, P(XR, 0, ZR));
  const escala = (175 * pe.s) / (345 * (H / 1080));
  const el = (
    <g>
      <ellipse cx={pe.x} cy={pe.y + 1} rx={26 * pe.s} ry={6 * pe.s} fill="#000" opacity={0.4} />
      <StickChains x={pe.x / W} y={pe.y / H} escala={escala} largura={W} altura={H} angulos={ang} rig={{ olho, boca }} />
    </g>
  );
  return { prof: pe.prof, el };
};

export const TesteFala: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / FPS;
  const { p, fim } = planoEm(t);
  const u = clamp((t - p.t) / (fim - p.t));
  const v = p.de.map((d, i) => d + ((p.para[i] ?? d) - d) * sm(u));
  const cam: Cam = { x: v[0], y: v[1], z: v[2], yaw: v[3], pitch: v[4], focal: p.focal, horizonte: 0.5 * H, W, H };
  const boca = (DADOS.boca[f] ?? 'X') as BocaRig;
  const ang = poseEm(t, f);
  const tenso = p.nome === 'super-close' || p.nome === 'medio-holandes';
  const luz = tenso ? 0.82 : 1;
  const leg = DADOS.legendas.find((l) => t >= l.t - 0.05 && t < l.ate + 0.1);
  const perigo = /reflexo|olhos|sai/i;
  const abre = clamp(t / 0.2);
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <AbsoluteFill style={{ opacity: abre, transform: p.holandes ? `rotate(${p.holandes}deg) scale(1.1)` : undefined, filter: tenso ? 'saturate(0.7) contrast(1.08)' : undefined }}>
        <Banheiro cam={cam} t={t} luz={luz} atores={[figura(cam, ang, olhoEm(f), boca)]} celular={false} />
        <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 40%, rgba(0,0,0,0) ${tenso ? 30 : 42}%, rgba(2,3,6,0.82) 100%)` }} />
        <Grao />
      </AbsoluteFill>
      {leg && (
        <AbsoluteFill style={{ justifyContent: 'flex-start', alignItems: 'center', paddingTop: H * 0.79 }}>
          <div style={{ fontFamily: 'Inter, Arial, sans-serif', fontWeight: 900, fontSize: 74, lineHeight: 1.05, textAlign: 'center', maxWidth: W * 0.86, color: '#f2efe8', WebkitTextStroke: '10px #000', paintOrder: 'stroke fill', letterSpacing: -1 }}>
            {leg.texto.split(' ').map((w, i) => <span key={i} style={{ color: perigo.test(w) ? '#ff3346' : undefined }}>{w}{' '}</span>)}
          </div>
        </AbsoluteFill>
      )}
      <Audio src={staticFile('episodios/TESTE-FALA/mix.wav')} />
    </AbsoluteFill>
  );
};
