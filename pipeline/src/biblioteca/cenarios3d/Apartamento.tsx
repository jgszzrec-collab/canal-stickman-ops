import React from 'react';
import { Cam, V3, poli, proj, caixa, rgb } from './motor3d';

// ---------------------------------------------------------------------------
// Cenário 3D: apartamento à noite (Criador de cenário). Tudo em código.
// Sala de 900 x 700 cm, pé-direito 270. Parede do fundo em z = 350 com a porta
// de entrada (vão iluminado pelo corredor). Janela com luar na parede direita.
// Armário alto encostado na parede do fundo, à esquerda da porta. Parâmetros: pés atrás da porta, tremor do armário.
// ---------------------------------------------------------------------------
export const SALA = { xE: -450, xD: 450, zFundo: 350, zFrente: -900, teto: -270 };
export const PORTA = { x0: 100, x1: 190, alt: 210 };
export const ARMARIO = { min: { x: -300, y: -205, z: 283 }, max: { x: -185, y: 0, z: 348 } };

type Props = { cam: Cam; pes: number; tremorArmario: number; t: number; profundidadeAtor?: number; ator?: React.ReactNode };

export const Apartamento: React.FC<Props> = ({ cam, pes, tremorArmario, t, profundidadeAtor = 1e9, ator }) => {
  const { xE, xD, zFundo, zFrente, teto } = SALA;
  const P = (x: number, y: number, z: number): V3 => ({ x, y, z });
  const pisca = 0.94 + 0.06 * Math.sin(t * 9.1) * Math.sin(t * 3.3); // lâmpada do corredor
  // tábuas do piso (linhas ao longo da profundidade)
  const tabuas: React.ReactNode[] = [];
  for (let x = xE; x <= xD; x += 30) tabuas.push(<polygon key={`tb${x}`} points={poli(cam, [P(x, 0, zFrente), P(x + 1.2, 0, zFrente), P(x + 1.2, 0, zFundo), P(x, 0, zFundo)])} fill="#3b3a40" opacity={0.55} />);
  for (let z = zFundo - 120; z > zFrente; z -= 120) for (let x = xE + ((z / 120) % 2 ? 0 : 15); x < xD; x += 30) {
    tabuas.push(<polygon key={`tj${x}_${z}`} points={poli(cam, [P(x, 0, z), P(x + 30, 0, z), P(x + 30, 0, z + 1.5), P(x, 0, z + 1.5)])} fill="#3b3a40" opacity={0.35} />);
  }
  // armário (com tremor)
  const dx = tremorArmario * Math.sin(t * 90) * 2.2;
  const ar = { min: { ...ARMARIO.min, x: ARMARIO.min.x + dx }, max: { ...ARMARIO.max, x: ARMARIO.max.x + dx } };
  const facesArm = caixa(cam, ar.min, ar.max, [92, 72, 58]);
  const fz = ar.min.z - 0.5;
  const armario = (
    <g key="armario">
      <polygon points={poli(cam, [P(ar.min.x - 10, 0, ar.min.z - 8), P(ar.max.x + 10, 0, ar.min.z - 8), P(ar.max.x + 14, 0, ar.max.z), P(ar.min.x - 6, 0, ar.max.z)])} fill="#000" opacity={0.28} />
      {facesArm.sort((a, b) => b.prof - a.prof).map((f, i) => <polygon key={i} points={poli(cam, f.pts)} fill={rgb(f.cor)} stroke="#141216" strokeWidth={3} strokeLinejoin="round" />)}
      {/* duas portas, frestas e puxadores */}
      <polygon points={poli(cam, [P((ar.min.x + ar.max.x) / 2 - 0.8, -195, fz), P((ar.min.x + ar.max.x) / 2 + 0.8, -195, fz), P((ar.min.x + ar.max.x) / 2 + 0.8, -10, fz), P((ar.min.x + ar.max.x) / 2 - 0.8, -10, fz)])} fill="#0d0c0e" />
      {[-7, 5].map((o) => { const q = proj(cam, P((ar.min.x + ar.max.x) / 2 + o, -105, fz)); return <rect key={o} x={q.x - 1.2 * q.s} y={q.y - 4.5 * q.s} width={2.4 * q.s} height={9 * q.s} rx={1.2 * q.s} fill="#c9b48a" opacity={0.8} />; })}
      <polygon points={poli(cam, [P(ar.min.x + 4, -14, fz), P(ar.max.x - 4, -14, fz), P(ar.max.x - 4, -12, fz), P(ar.min.x + 4, -12, fz)])} fill="#0d0c0e" />
    </g>
  );
  // vão de luz sob a porta e luz derramada no chão (com a sombra dos pés)
  const { x0, x1, alt } = PORTA;
  const vao = (
    <g key="vao">
      <polygon points={poli(cam, [P(x0 + 4, 0, zFundo - 0.5), P(x1 - 4, 0, zFundo - 0.5), P(x1 + 40, 0, zFundo - 120), P(x0 - 40, 0, zFundo - 120)])} fill="url(#derrame)" opacity={pisca} />
      <polygon points={poli(cam, [P(x0 + 4, -2.2, zFundo - 0.6), P(x1 - 4, -2.2, zFundo - 0.6), P(x1 - 4, 0, zFundo - 0.6), P(x0 + 4, 0, zFundo - 0.6)])} fill="#ffd98c" opacity={pisca} />
      {pes > 0 && [128, 153].map((px) => (
        <g key={px} opacity={pes}>
          <polygon points={poli(cam, [P(px, -2.3, zFundo - 0.7), P(px + 13, -2.3, zFundo - 0.7), P(px + 13, 0, zFundo - 0.7), P(px, 0, zFundo - 0.7)])} fill="#0b0908" />
          <polygon points={poli(cam, [P(px, 0, zFundo - 0.8), P(px + 13, 0, zFundo - 0.8), P(px + 22, 0, zFundo - 95), P(px - 9, 0, zFundo - 95)])} fill="#0b0908" opacity={0.55} />
        </g>
      ))}
    </g>
  );
  const parede = (pts: V3[], fill: string, key: string) => <polygon key={key} points={poli(cam, pts)} fill={fill} />;
  const ativo = profundidadeAtor > 25;
  const armProf = (ar.min.z + ar.max.z) / 2 - cam.z;
  return (
    <svg width={cam.W} height={cam.H} style={{ position: 'absolute' }}>
      <defs>
        <linearGradient id="fundo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#59617a" /><stop offset="1" stopColor="#7b8296" /></linearGradient>
        <linearGradient id="lado" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#444b5f" /><stop offset="1" stopColor="#626a80" /></linearGradient>
        <linearGradient id="ladoD" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stopColor="#3f4559" /><stop offset="1" stopColor="#5d6579" /></linearGradient>
        <linearGradient id="piso" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#5c5357" /><stop offset="1" stopColor="#6e666a" /></linearGradient>
        <radialGradient id="derrame" cx="0.5" cy="0" r="1"><stop offset="0" stopColor="#ffcf7a" stopOpacity="0.7" /><stop offset="1" stopColor="#ffcf7a" stopOpacity="0" /></radialGradient>
        <linearGradient id="luar" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stopColor="#bcd3ff" stopOpacity="0.45" /><stop offset="1" stopColor="#bcd3ff" stopOpacity="0" /></linearGradient>
      </defs>
      {parede([P(xE, teto, zFundo), P(xD, teto, zFundo), P(xD, 0, zFundo), P(xE, 0, zFundo)], 'url(#fundo)', 'f')}
      {parede([P(xE, teto, zFrente), P(xE, teto, zFundo), P(xE, 0, zFundo), P(xE, 0, zFrente)], 'url(#lado)', 'e')}
      {parede([P(xD, teto, zFundo), P(xD, teto, zFrente), P(xD, 0, zFrente), P(xD, 0, zFundo)], 'url(#ladoD)', 'd')}
      {parede([P(xE, teto, zFrente), P(xD, teto, zFrente), P(xD, teto, zFundo), P(xE, teto, zFundo)], '#353a4a', 't')}
      {parede([P(xE, 0, zFundo), P(xD, 0, zFundo), P(xD, 0, zFrente), P(xE, 0, zFrente)], 'url(#piso)', 'p')}
      {tabuas}
      {/* rodapés */}
      {parede([P(xE, -10, zFundo - 0.3), P(xD, -10, zFundo - 0.3), P(xD, 0, zFundo - 0.3), P(xE, 0, zFundo - 0.3)], '#3d4254', 'r1')}
      {parede([P(xE + 0.3, -10, zFrente), P(xE + 0.3, -10, zFundo), P(xE + 0.3, 0, zFundo), P(xE + 0.3, 0, zFrente)], '#3a3f50', 'r2')}
      {parede([P(xD - 0.3, -10, zFundo), P(xD - 0.3, -10, zFrente), P(xD - 0.3, 0, zFrente), P(xD - 0.3, 0, zFundo)], '#3a3f50', 'r3')}
      {/* porta: batente, folha, maçaneta, olho mágico */}
      {parede([P(x0 - 8, -alt - 8, zFundo - 0.2), P(x1 + 8, -alt - 8, zFundo - 0.2), P(x1 + 8, 0, zFundo - 0.2), P(x0 - 8, 0, zFundo - 0.2)], '#2f2a2c', 'b')}
      {parede([P(x0, -alt, zFundo - 0.4), P(x1, -alt, zFundo - 0.4), P(x1, -2.2, zFundo - 0.4), P(x0, -2.2, zFundo - 0.4)], '#4a3f3d', 'fl')}
      {parede([P(x0 + 10, -alt + 15, zFundo - 0.5), P(x1 - 10, -alt + 15, zFundo - 0.5), P(x1 - 10, -120, zFundo - 0.5), P(x0 + 10, -120, zFundo - 0.5)], '#433937', 'pn1')}
      {parede([P(x0 + 10, -105, zFundo - 0.5), P(x1 - 10, -105, zFundo - 0.5), P(x1 - 10, -15, zFundo - 0.5), P(x0 + 10, -15, zFundo - 0.5)], '#433937', 'pn2')}
      {(() => { const q = proj(cam, P(x1 - 12, -100, zFundo - 1)); return <circle cx={q.x} cy={q.y} r={3.2 * q.s} fill="#b9a27a" />; })()}
      {(() => { const q = proj(cam, P((x0 + x1) / 2, -155, zFundo - 1)); return <circle cx={q.x} cy={q.y} r={1.3 * q.s} fill="#ffd98c" opacity={0.85 * pisca} />; })()}
      {/* interruptor ao lado da porta */}
      {parede([P(x0 - 30, -112, zFundo - 0.3), P(x0 - 22, -112, zFundo - 0.3), P(x0 - 22, -100, zFundo - 0.3), P(x0 - 30, -100, zFundo - 0.3)], '#9aa0ad', 'int')}
      {/* quadro torto na parede do fundo */}
      {parede([P(-80, -180, zFundo - 0.3), P(0, -184, zFundo - 0.3), P(2, -128, zFundo - 0.3), P(-78, -124, zFundo - 0.3)], '#2c2a2e', 'q1')}
      {parede([P(-74, -174, zFundo - 0.4), P(-6, -178, zFundo - 0.4), P(-4, -134, zFundo - 0.4), P(-72, -130, zFundo - 0.4)], '#6d7488', 'q2')}
      {/* janela na parede direita com luar */}
      {parede([P(xD - 0.4, -205, 280), P(xD - 0.4, -205, 130), P(xD - 0.4, -95, 130), P(xD - 0.4, -95, 280)], '#a8bde6', 'j')}
      {parede([P(xD - 0.6, -205, 204), P(xD - 0.6, -205, 206), P(xD - 0.6, -95, 206), P(xD - 0.6, -95, 204)], '#2a2e3a', 'j1')}
      {parede([P(xD - 0.6, -151, 280), P(xD - 0.6, -151, 130), P(xD - 0.6, -149, 130), P(xD - 0.6, -149, 280)], '#2a2e3a', 'j2')}
      {parede([P(xD, 0, 300), P(xD, 0, 110), P(xD - 380, 0, 170), P(xD - 380, 0, 330)], 'url(#luar)', 'luar')}
      {vao}
      {/* objetos em ordem de profundidade: armário e personagem */}
      {profundidadeAtor < armProf ? [armario, ativo ? <g key="ator">{ator}</g> : null] : [ativo ? <g key="ator">{ator}</g> : null, armario]}
    </svg>
  );
};
