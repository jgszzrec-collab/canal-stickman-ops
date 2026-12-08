import React from 'react';
import { AbsoluteFill, useCurrentFrame, random } from 'remotion';

export const Vinheta: React.FC = () => (
  <AbsoluteFill style={{ background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 45%, rgba(0,0,0,0.85) 100%)' }} />
);

export const Grao: React.FC = () => {
  const f = useCurrentFrame();
  const x = Math.floor(random(`gx${f}`) * 100);
  const y = Math.floor(random(`gy${f}`) * 100);
  return (
    <AbsoluteFill style={{ opacity: 0.12, mixBlendMode: 'screen' }}>
      <svg width="100%" height="100%">
        <filter id="ruido"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={f % 50} /></filter>
        <rect x={-x} y={-y} width="120%" height="120%" filter="url(#ruido)" />
      </svg>
    </AbsoluteFill>
  );
};

export const Flicker: React.FC = () => {
  const f = useCurrentFrame();
  const apaga = random(`fl-${Math.floor(f / 2)}`) < 0.05;
  return <AbsoluteFill style={{ backgroundColor: 'black', opacity: apaga ? 0.55 : 0 }} />;
};

export const Legenda: React.FC<{ texto: string; vertical?: boolean }> = ({ texto, vertical }) => (
  <AbsoluteFill style={vertical
    ? { justifyContent: 'flex-start', alignItems: 'center', paddingTop: 360 }
    : { justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 70 }}>
    <div style={{
      color: 'white', fontFamily: 'Arial Black, Arial, sans-serif', fontSize: vertical ? 64 : 44,
      textAlign: 'center', maxWidth: '86%', textShadow: '0 0 12px black, 0 4px 0 black', lineHeight: 1.2,
    }}>{texto}</div>
  </AbsoluteFill>
);
