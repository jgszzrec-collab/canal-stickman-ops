import React from 'react';
import { useCurrentFrame, random } from 'remotion';
import { cores } from './tema';

type P = { largura: number; altura: number };

// Posto de gasolina de estrada à noite, com lâmpada que pisca
export const PostoNoite: React.FC<P> = ({ largura: W, altura: H }) => {
  const f = useCurrentFrame();
  const piscando = random(`luz-${Math.floor(f / 3)}`) < 0.12;
  const chao = H * 0.82;
  return (
    <g>
      <rect width={W} height={H} fill={cores.fundo} />
      {Array.from({ length: 60 }).map((_, i) => (
        <circle key={i} cx={random(`sx${i}`) * W} cy={random(`sy${i}`) * H * 0.45} r={random(`sr${i}`) * 2 + 0.5} fill="#ffffff" opacity={0.5} />
      ))}
      <path d={`M0 ${chao - 40} Q${W * 0.25} ${chao - 120} ${W * 0.5} ${chao - 60} T${W} ${chao - 90} V${chao} H0Z`} fill={cores.noite} />
      <rect y={chao} width={W} height={H - chao} fill="#06080f" />
      {/* cobertura do posto */}
      <rect x={W * 0.52} y={H * 0.28} width={W * 0.42} height={H * 0.05} fill={cores.cinza} />
      <rect x={W * 0.56} y={H * 0.33} width={14} height={chao - H * 0.33} fill={cores.cinza} />
      <rect x={W * 0.9} y={H * 0.33} width={14} height={chao - H * 0.33} fill={cores.cinza} />
      {/* bomba */}
      <rect x={W * 0.7} y={chao - 150} width={70} height={150} rx={8} fill={cores.cinza} />
      <rect x={W * 0.7 + 12} y={chao - 132} width={46} height={30} fill="#0e1424" />
      {/* lâmpada */}
      <rect x={W * 0.72} y={H * 0.33} width={120} height={10} fill={piscando ? '#444' : cores.luz} />
      {!piscando && (
        <polygon points={`${W * 0.72},${H * 0.34} ${W * 0.72 + 120},${H * 0.34} ${W * 0.8 + 160},${chao} ${W * 0.64 - 40},${chao}`} fill={cores.luz} opacity={0.08} />
      )}
      {/* loja de conveniência */}
      <rect x={W * 0.08} y={chao - 260} width={W * 0.34} height={260} fill={cores.noite} stroke={cores.cinza} strokeWidth={4} />
      <rect x={W * 0.12} y={chao - 200} width={W * 0.12} height={120} fill={piscando ? '#1a1f30' : '#3a3420'} />
      <rect x={W * 0.28} y={chao - 200} width={W * 0.1} height={200} fill="#1a1f30" />
    </g>
  );
};

// Estúdio branco no estilo da referência: fundo claro, linha de chão suave
export const EstudioBranco: React.FC<P> = ({ largura: W, altura: H }) => {
  const chao = H * 0.82;
  return (
    <g>
      <defs>
        <radialGradient id="eb-luz" cx="50%" cy="45%" r="75%"><stop offset="0%" stopColor="#ffffff" /><stop offset="100%" stopColor="#e9e9e6" /></radialGradient>
      </defs>
      <rect width={W} height={H} fill="url(#eb-luz)" />
      <rect y={chao} width={W} height={H - chao} fill="#e2e2de" />
      <line x1={0} x2={W} y1={chao} y2={chao} stroke="#cfcfca" strokeWidth={3} />
    </g>
  );
};

// Fundo branco liso, sem chão desenhado (como as telas brancas da referência)
export const Branco: React.FC<P> = ({ largura: W, altura: H }) => <rect width={W} height={H} fill="#ffffff" />;

export const CATALOGO_CENARIOS = { 'posto-noite': PostoNoite, 'estudio-branco': EstudioBranco, branco: Branco } as const;
export type CenarioId = keyof typeof CATALOGO_CENARIOS;
