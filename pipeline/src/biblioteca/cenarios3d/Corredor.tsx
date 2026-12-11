import React from 'react';
import { Cam, V3, poli, proj, discoChao, semente } from './motor3d';

// ---------------------------------------------------------------------------
// Cenário 3D: corredor do prédio visto pelo olho mágico (Criador de cenário, v2).
// Lente olho de peixe simulada: grande angular + máscara circular + vinheta forte.
// Três lâmpadas no teto, a primeira falhando. Vazio. Portas dos dois lados.
// ---------------------------------------------------------------------------
const P = (x: number, y: number, z: number): V3 => ({ x, y, z });
const C = { xE: -95, xD: 95, teto: -255, comp: 1600 };

export const Corredor: React.FC<{ W: number; H: number; t: number; deriva?: number }> = ({ W, H, t, deriva = 0 }) => {
  const cam: Cam = { x: 8 + deriva * 3, y: -158, z: -10, focal: W * 0.42, horizonte: H * 0.5, W, H, yaw: 0.02 * Math.sin(t * 0.7) };
  const pg = (pts: V3[], fill: string, extra: Record<string, unknown> = {}, key?: string) => { const d = poli(cam, pts); return d ? <polygon key={key} points={d} fill={fill} {...extra} /> : null; };
  const L = [{ z: 220, falha: true }, { z: 760, falha: false }, { z: 1300, falha: false }];
  const brilho = (l: { falha: boolean }, i: number) => (l.falha ? (Math.sin(t * 23) * Math.sin(t * 5.1) > 0.35 || semente(Math.floor(t * 12) + i) > 0.85 ? 0.15 : 1) : 0.85);
  const ladrilhos: React.ReactNode[] = [];
  for (let z = 0; z < C.comp; z += 40) for (let x = C.xE; x < C.xD; x += 38) {
    const esc = ((x - C.xE) / 38 + z / 40) % 2 === 0;
    ladrilhos.push(pg([P(x, 0, z), P(x + 38, 0, z), P(x + 38, 0, z + 40), P(x, 0, z + 40)], esc ? '#3a3a33' : '#2c2c27', { stroke: '#1d1d19', strokeWidth: 0.6 }, `l${x}_${z}`));
  }
  const portas = [{ lado: -1, z: 380 }, { lado: 1, z: 560 }, { lado: -1, z: 1000 }, { lado: 1, z: 1180 }];
  return (
    <svg width={W} height={H} style={{ position: 'absolute' }}>
      <defs>
        <radialGradient id="lenteVinheta" cx="0.5" cy="0.5" r="0.5"><stop offset="0.55" stopColor="#000" stopOpacity="0" /><stop offset="0.92" stopColor="#000" stopOpacity="0.85" /><stop offset="1" stopColor="#000" stopOpacity="1" /></radialGradient>
        <radialGradient id="poca" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#e8e2b8" stopOpacity="0.55" /><stop offset="1" stopColor="#e8e2b8" stopOpacity="0" /></radialGradient>
        <clipPath id="olho"><circle cx={W / 2} cy={H * 0.5} r={W * 0.46} /></clipPath>
        <filter id="lente"><feGaussianBlur stdDeviation="0.8" /></filter>
      </defs>
      <rect width={W} height={H} fill="#000" />
      <g clipPath="url(#olho)" filter="url(#lente)">
        <rect width={W} height={H} fill="#0d0d0b" />
        {pg([P(C.xE, C.teto, 0), P(C.xE, C.teto, C.comp), P(C.xE, 0, C.comp), P(C.xE, 0, 0)], '#4a4a3c', {}, 'pe')}
        {pg([P(C.xD, C.teto, C.comp), P(C.xD, C.teto, 0), P(C.xD, 0, 0), P(C.xD, 0, C.comp)], '#45453a', {}, 'pd')}
        {pg([P(C.xE, C.teto, 0), P(C.xD, C.teto, 0), P(C.xD, C.teto, C.comp), P(C.xE, C.teto, C.comp)], '#2a2a24', {}, 'te')}
        {pg([P(C.xE, C.teto, C.comp), P(C.xD, C.teto, C.comp), P(C.xD, 0, C.comp), P(C.xE, 0, C.comp)], '#0b0b0a', {}, 'fim')}
        {ladrilhos}
        {/* faixa de rodapé e meia-parede mais escura */}
        {[-1, 1].map((l) => pg([P(l * 94.5, -95, 0), P(l * 94.5, -95, C.comp), P(l * 94.5, 0, C.comp), P(l * 94.5, 0, 0)], '#33332a', {}, `mp${l}`))}
        {portas.map((p, i) => (
          <g key={i}>
            {pg([P(p.lado * 94, -212, p.z), P(p.lado * 94, -212, p.z + 92), P(p.lado * 94, 0, p.z + 92), P(p.lado * 94, 0, p.z)], '#241a14', {}, `po${i}`)}
            {(() => { const q = proj(cam, P(p.lado * 93, -100, p.z + 80)); return q.prof > 10 ? <circle cx={q.x} cy={q.y} r={2.5 * q.s} fill="#7d6a48" /> : null; })()}
            {(() => { const a = proj(cam, P(p.lado * 93, -228, p.z + 30)); return a.prof > 10 ? <text x={a.x} y={a.y} fontSize={10 * a.s} fill="#9a9478" fontFamily="monospace">{`${70 + i}`}</text> : null; })()}
          </g>
        ))}
        {/* lâmpadas e poças de luz */}
        {L.map((l, i) => {
          const b = brilho(l, i);
          const q = proj(cam, P(0, C.teto + 4, l.z));
          return (
            <g key={`lu${i}`}>
              {pg(discoChao(cam, 0, l.z, 110, 120), 'url(#poca)', { opacity: b }, `pc${i}`)}
              {[-1, 1].map((lado) => pg([P(lado * 94.4, -200, l.z - 120), P(lado * 94.4, -200, l.z + 120), P(lado * 94.4, 0, l.z + 120), P(lado * 94.4, 0, l.z - 120)], '#e8e2b8', { opacity: 0.1 * b }, `pl${i}${lado}`))}
              <ellipse cx={q.x} cy={q.y} rx={22 * q.s} ry={5 * q.s} fill={b > 0.5 ? '#fff6d6' : '#5a5648'} />
              <ellipse cx={q.x} cy={q.y + 12 * q.s} rx={70 * q.s} ry={40 * q.s} fill="#fff6d6" opacity={0.08 * b} />
            </g>
          );
        })}
        {/* tinta fria + grão */}
        <rect width={W} height={H} fill="#1f3a40" opacity={0.18} style={{ mixBlendMode: 'color' }} />
        <rect width={W} height={H} fill="url(#lenteVinheta)" />
      </g>
      {/* aro do olho mágico */}
      <circle cx={W / 2} cy={H * 0.5} r={W * 0.46} fill="none" stroke="#000" strokeWidth={W * 0.05} />
      <ellipse cx={W * 0.4} cy={H * 0.38} rx={W * 0.12} ry={W * 0.05} fill="#fff" opacity={0.04} transform={`rotate(-30 ${W * 0.4} ${H * 0.38})`} />
    </svg>
  );
};
