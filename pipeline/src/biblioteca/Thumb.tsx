import React from 'react';
import { AbsoluteFill } from 'remotion';
import { PostoNoite } from './Cenarios';
import { Stickman } from './Stickman';
import { Vinheta } from './Efeitos';
import { cores } from './tema';

export const Thumb: React.FC<{ titulo: string }> = ({ titulo }) => (
  <AbsoluteFill>
    <svg width={1280} height={720} viewBox="0 0 1920 1080">
      <PostoNoite largura={1920} altura={1080} />
      <Stickman pose="encolhido" expressao="medo" x={0.34} escala={1.6} largura={1920} altura={1080} />
      <Stickman pose="parado" expressao="neutro" x={0.76} escala={2.1} cor={cores.perigo} largura={1920} altura={1080} />
    </svg>
    <Vinheta />
    <AbsoluteFill style={{ padding: 40 }}>
      <div style={{ fontFamily: 'Arial Black, Arial, sans-serif', fontSize: 84, color: 'white', lineHeight: 1, textShadow: '0 6px 0 black, 0 0 20px black', maxWidth: 640 }}>
        {titulo}
      </div>
    </AbsoluteFill>
  </AbsoluteFill>
);
