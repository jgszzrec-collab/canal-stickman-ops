import React from 'react';
import { Cam, V3, poli, proj, caixa, rgb, discoChao, semente, LUZ_LUA } from './motor3d';

// ---------------------------------------------------------------------------
// Cenário 3D realista (Criador de cenário, v2): apartamento à noite.
// Luz motivada: vão da porta (quente), luar pela janela (frio), standby da TV (vermelho).
// Texturas e detalhes em código: tábuas com tons variados, reboco com ruído, oclusão
// nos cantos, feixe de luar com poeira, objetos que contam a história (chave reserva do
// vizinho, foto dele, armário com uma porta entreaberta desde o primeiro plano).
// ---------------------------------------------------------------------------
export const SALA2 = { xE: -450, xD: 450, zFundo: 350, zFrente: -900, teto: -270 };
export const PORTA2 = { x0: 100, x1: 190, alt: 210 };
export const ARMARIO2 = { x0: -300, x1: -185, z0: 283, z1: 348, alt: 205 };
const JANELA = { z0: 130, z1: 280, y0: -205, y1: -95 };

export type ApProps = {
  cam: Cam; t: number;
  pes: number;          // 0..1 sombra de dois pés no vão
  abaixado: number;     // 0..1 a sombra cresce como se alguém se abaixasse
  portaArmario: number; // graus de abertura da porta direita do armário
  tremorArmario: number;
  balancoChave: number; // amplitude do balanço da chave (graus)
  desfoque?: number;    // px de desfoque do cenário (profundidade de campo)
  ator?: React.ReactNode; sombraAtor?: React.ReactNode; profAtor?: number;
};

const P = (x: number, y: number, z: number): V3 => ({ x, y, z });

export const ApartamentoNoite: React.FC<ApProps> = ({ cam, t, pes, abaixado, portaArmario, tremorArmario, balancoChave, desfoque = 0, ator, sombraAtor, profAtor = 1e9 }) => {
  const { xE, xD, zFundo, zFrente, teto } = SALA2;
  const pg = (pts: V3[], fill: string, extra: Record<string, unknown> = {}, key?: string) => {
    const d = poli(cam, pts);
    return d ? <polygon key={key} points={d} fill={fill} {...extra} /> : null;
  };
  const corredor = 0.93 + 0.07 * Math.sin(t * 9.1) * Math.sin(t * 3.3) - (Math.sin(t * 1.7) > 0.985 ? 0.5 : 0); // lâmpada do corredor falhando
  // ---------- piso: tábuas de 18 cm com tom variado ----------
  const piso: React.ReactNode[] = [];
  let k = 0;
  for (let x = xE; x < xD; x += 18) {
    k++;
    // cada fileira tem emendas em pontos diferentes
    let z = zFrente;
    let j = 0;
    while (z < zFundo) {
      const comp = 120 + 160 * semente(k * 31 + j);
      const z2 = Math.min(zFundo, z + comp);
      const tom = 0.82 + 0.3 * semente(k * 7 + j * 13);
      piso.push(pg([P(x, 0, z), P(x + 18, 0, z), P(x + 18, 0, z2), P(x, 0, z2)], rgb([68 * tom, 54 * tom, 50 * tom]), { stroke: '#1c1517', strokeWidth: 0.8 }, `tb${k}_${j}`));
      z = z2 + 0.6; j++;
    }
  }
  // ---------- armário com porta entreaberta ----------
  const tr = tremorArmario * Math.sin(t * 95) * 2.4;
  const A = { ...ARMARIO2, x0: ARMARIO2.x0 + tr, x1: ARMARIO2.x1 + tr };
  const meio = (A.x0 + A.x1) / 2;
  const faces = caixa(cam, P(A.x0, -A.alt, A.z0), P(A.x1, 0, A.z1), [70, 52, 44]);
  const th = (portaArmario * Math.PI) / 180, larg = A.x1 - meio;
  const livre = P(A.x1 - larg * Math.cos(th), 0, A.z0 - larg * Math.sin(th));
  const armario = (
    <g key="armario">
      {pg([P(A.x0 - 6, 0, A.z0 - 14), P(A.x1 + 10, 0, A.z0 - 14), P(A.x1 + 10, 0, A.z1), P(A.x0 - 6, 0, A.z1)], '#000', { opacity: 0.45 }, 'sa')}
      {faces.sort((a, b) => b.prof - a.prof).map((f, i) => pg(f.pts, rgb(f.cor), { stroke: '#0c0a0b', strokeWidth: 2, strokeLinejoin: 'round' }, `fa${i}`))}
      {/* veios da madeira */}
      {[0.2, 0.45, 0.7].map((u) => pg([P(A.x0 + 4, -A.alt + 8, A.z0 - 0.3), P(meio - 3, -A.alt + 8, A.z0 - 0.3), P(meio - 3, -A.alt + 9, A.z0 - 0.3), P(A.x0 + 4, -A.alt + 9, A.z0 - 0.3)].map((p) => ({ ...p, y: p.y + u * A.alt })), '#3a2a24', { opacity: 0.5 }, `ve${u}`))}
      {/* fresta: o escuro de dentro */}
      {pg([P(meio, -A.alt + 3, A.z0 - 0.2), P(A.x1 - 2, -A.alt + 3, A.z0 - 0.2), P(A.x1 - 2, -3, A.z0 - 0.2), P(meio, -3, A.z0 - 0.2)], '#030203', {}, 'dentro')}
      {/* porta direita girando na dobradiça */}
      {pg([P(A.x1, -A.alt + 3, A.z0 - 0.5), livre && P(livre.x, -A.alt + 3, livre.z), P(livre.x, -3, livre.z), P(A.x1, -3, A.z0 - 0.5)], rgb([78 - portaArmario, 58 - portaArmario * 0.8, 49 - portaArmario * 0.6]), { stroke: '#0c0a0b', strokeWidth: 2 }, 'porta')}
      {(() => { const q = proj(cam, P(livre.x + 6 * Math.cos(th), -105, livre.z + 6 * Math.sin(th) - 1)); return <rect x={q.x - 1.2 * q.s} y={q.y - 5 * q.s} width={2.4 * q.s} height={10 * q.s} rx={1.2 * q.s} fill="#a08a63" />; })()}
      {(() => { const q = proj(cam, P(meio - 6, -105, A.z0 - 1)); return <rect x={q.x - 1.2 * q.s} y={q.y - 5 * q.s} width={2.4 * q.s} height={10 * q.s} rx={1.2 * q.s} fill="#a08a63" />; })()}
      {pg([P(A.x0 - 3, -A.alt - 4, A.z0 - 2), P(A.x1 + 3, -A.alt - 4, A.z0 - 2), P(A.x1 + 3, -A.alt + 2, A.z0 - 2), P(A.x0 - 3, -A.alt + 2, A.z0 - 2)], '#2b201c', {}, 'cornija')}
    </g>
  );
  // ---------- luar: mancha no chão + feixe com poeira ----------
  const dir = LUZ_LUA;
  const noChao = (p: V3) => { const u = -p.y / dir.y; return P(p.x + dir.x * u, 0, p.z + dir.z * u); };
  const jan = [P(xD, JANELA.y0, JANELA.z0), P(xD, JANELA.y0, JANELA.z1), P(xD, JANELA.y1, JANELA.z1), P(xD, JANELA.y1, JANELA.z0)];
  const mancha = jan.map(noChao);
  const caixilhoV = [P(xD, JANELA.y0, 204), P(xD, JANELA.y1, 204)].map(noChao), caixilhoH = [P(xD, -150, JANELA.z0), P(xD, -150, JANELA.z1)].map(noChao);
  const poeira: React.ReactNode[] = [];
  for (let i = 0; i < 70; i++) {
    const u = semente(i * 3.1), v = semente(i * 7.7), w = semente(i * 1.3);
    const a = P(xD, JANELA.y0 + (JANELA.y1 - JANELA.y0) * v, JANELA.z0 + (JANELA.z1 - JANELA.z0) * w), b = noChao(a);
    const s = (u + t * 0.015 * (0.5 + semente(i))) % 1;
    const p = P(a.x + (b.x - a.x) * s + Math.sin(t * 0.6 + i) * 4, a.y + (b.y - a.y) * s + Math.cos(t * 0.5 + i * 2) * 3, a.z + (b.z - a.z) * s);
    const q = proj(cam, p);
    if (q.prof > 30) poeira.push(<circle key={`po${i}`} cx={q.x} cy={q.y} r={Math.max(0.6, 0.45 * q.s)} fill="#dfe8ff" opacity={0.18 + 0.25 * semente(i * 9)} />);
  }
  // poeira na luz do vão
  for (let i = 0; i < 26; i++) {
    const p = P(110 + 70 * semente(i * 5.3), -2 - 35 * ((semente(i * 2.9) + t * 0.02) % 1), zFundo - 6 - 90 * semente(i * 4.1));
    const q = proj(cam, p);
    if (q.prof > 30) poeira.push(<circle key={`pv${i}`} cx={q.x} cy={q.y} r={Math.max(0.6, 0.35 * q.s)} fill="#ffd9a0" opacity={0.25 * corredor} />);
  }
  // ---------- vão da porta e sombra dos pés ----------
  const { x0, x1, alt } = PORTA2;
  const vao = (
    <g key="vao">
      {pg(discoChao(cam, 145, zFundo, 150, 135), 'url(#derrame2)', { opacity: corredor }, 'derr')}
      {pg([P(x0 + 3, -2.4, zFundo - 0.6), P(x1 - 3, -2.4, zFundo - 0.6), P(x1 - 3, 0, zFundo - 0.6), P(x0 + 3, 0, zFundo - 0.6)], '#ffdc96', { opacity: corredor }, 'fio')}
      {pes > 0 && [127, 152].map((px, i) => (
        <g key={px} opacity={pes}>
          {pg([P(px, -2.5, zFundo - 0.7), P(px + 13, -2.5, zFundo - 0.7), P(px + 13, 0, zFundo - 0.7), P(px, 0, zFundo - 0.7)], '#060405', {}, `pe${i}`)}
          {pg([P(px, 0, zFundo - 0.8), P(px + 13, 0, zFundo - 0.8), P(px + 26 + i * 6, 0, zFundo - 120), P(px - 13 + i * 6, 0, zFundo - 120)], 'url(#sombraPe)', {}, `ps${i}`)}
        </g>
      ))}
      {abaixado > 0 && (
        <g opacity={abaixado}>
          {pg([P(122, -2.5, zFundo - 0.7), P(170, -2.5, zFundo - 0.7), P(170, 0, zFundo - 0.7), P(122, 0, zFundo - 0.7)], '#060405', {}, 'ab1')}
          {pg([P(122, 0, zFundo - 0.8), P(170, 0, zFundo - 0.8), P(200, 0, zFundo - 150), P(95, 0, zFundo - 150)], 'url(#sombraPe)', {}, 'ab2')}
        </g>
      )}
    </g>
  );
  // ---------- chave reserva pendurada (balança) e foto do vizinho ----------
  const ang = Math.sin(t * 2.2) * balancoChave * (Math.PI / 180);
  const gancho = proj(cam, P(222, -138, zFundo - 1));
  const kc = 14 * gancho.s;
  const chave = (
    <g key="chave" transform={`translate(${gancho.x} ${gancho.y}) rotate(${(ang * 180) / Math.PI})`}>
      <line x1={0} y1={0} x2={0} y2={kc * 0.5} stroke="#8c8c8c" strokeWidth={0.35 * gancho.s} />
      <circle cx={0} cy={kc * 0.68} r={kc * 0.2} fill="none" stroke="#b8a46f" strokeWidth={0.5 * gancho.s} />
      <rect x={-0.35 * gancho.s} y={kc * 0.86} width={0.7 * gancho.s} height={kc * 0.75} fill="#b8a46f" />
      <rect x={0.1 * gancho.s} y={kc * 1.35} width={0.6 * gancho.s} height={kc * 0.1} fill="#b8a46f" />
      <rect x={0.1 * gancho.s} y={kc * 1.5} width={0.45 * gancho.s} height={kc * 0.08} fill="#b8a46f" />
    </g>
  );
  const fq = proj(cam, P(214, -205, zFundo - 0.6)), fq2 = proj(cam, P(268, -162, zFundo - 0.6));
  const fw = fq2.x - fq.x, fh = fq2.y - fq.y;
  const foto = (
    <g key="foto">
      {pg([P(212, -207, zFundo - 0.4), P(270, -207, zFundo - 0.4), P(270, -160, zFundo - 0.4), P(212, -160, zFundo - 0.4)], '#1d1714', {}, 'mold')}
      <rect x={fq.x + fw * 0.06} y={fq.y + fh * 0.08} width={fw * 0.88} height={fh * 0.84} fill="#8f8a7c" />
      {/* o vizinho na foto: boneco sorrindo, desenhado em código */}
      <g transform={`translate(${fq.x + fw * 0.5} ${fq.y + fh * 0.36})`} stroke="#151213" strokeWidth={fw * 0.03} strokeLinecap="round" fill="none">
        <circle r={fw * 0.13} fill="#d9d3c4" />
        <path d={`M${-fw * 0.06} ${fw * 0.03} Q0 ${fw * 0.09} ${fw * 0.06} ${fw * 0.03}`} />
        <circle cx={-fw * 0.045} cy={-fw * 0.03} r={fw * 0.012} fill="#151213" />
        <circle cx={fw * 0.045} cy={-fw * 0.03} r={fw * 0.012} fill="#151213" />
        <line x1={0} y1={fw * 0.13} x2={0} y2={fh * 0.5} />
        <line x1={-fw * 0.14} y1={fh * 0.32} x2={fw * 0.14} y2={fh * 0.32} />
      </g>
      {/* fita preta de luto no canto */}
      <polygon points={`${fq.x + fw * 0.75},${fq.y} ${fq.x + fw},${fq.y} ${fq.x + fw},${fq.y + fh * 0.3}`} fill="#000" />
    </g>
  );
  // ---------- móveis ----------
  const moveis: Array<{ prof: number; el: React.ReactNode }> = [];
  const addCaixa = (min: V3, max: V3, cor: [number, number, number], key: string) => {
    const fs = caixa(cam, min, max, cor);
    const pc = proj(cam, P((min.x + max.x) / 2, 0, (min.z + max.z) / 2)).prof;
    moveis.push({ prof: pc, el: <g key={key}>{pg([P(min.x - 4, 0, min.z - 6), P(max.x + 6, 0, min.z - 6), P(max.x + 6, 0, max.z + 2), P(min.x - 4, 0, max.z + 2)], '#000', { opacity: 0.35 })}{fs.sort((a, b) => b.prof - a.prof).map((f, i) => pg(f.pts, rgb(f.cor), { stroke: '#0b0a0c', strokeWidth: 1.5, strokeLinejoin: 'round' }, `${key}${i}`))}</g> });
  };
  // sofá à esquerda, de frente para a TV
  addCaixa(P(-430, -42, -140), P(-250, 0, -40), [52, 48, 62], 'sof1');
  addCaixa(P(-430, -88, -40), P(-250, 0, -20), [48, 44, 58], 'sof2');
  addCaixa(P(-445, -60, -150), P(-430, 0, -20), [44, 40, 54], 'sof3');
  addCaixa(P(-250, -60, -150), P(-235, 0, -20), [44, 40, 54], 'sof4');
  // rack e TV à direita, com o LED de standby
  addCaixa(P(260, -48, 190), P(430, 0, 250), [40, 34, 33], 'rack');
  addCaixa(P(280, -128, 226), P(410, -50, 232), [14, 14, 16], 'tv');
  const led = proj(cam, P(400, -52, 225));
  // ---------- paredes e luz ----------
  const parede = (pts: V3[], fill: string, key: string) => pg(pts, fill, {}, key);
  const ordem = [...moveis, { prof: proj(cam, P(meio, 0, A.z0)).prof, el: armario }, ...(ator && profAtor > 25 ? [{ prof: profAtor, el: <g key="ator">{ator}</g> }] : [])].sort((a, b) => b.prof - a.prof);
  return (
    <svg width={cam.W} height={cam.H} style={{ position: 'absolute', filter: desfoque ? `blur(${desfoque}px)` : undefined }}>
      <defs>
        <linearGradient id="fundo2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#161a26" /><stop offset="1" stopColor="#262b39" /></linearGradient>
        <linearGradient id="ladoE2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#0f121b" /><stop offset="1" stopColor="#1f2431" /></linearGradient>
        <linearGradient id="ladoD2" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stopColor="#1a1f2c" /><stop offset="1" stopColor="#232838" /></linearGradient>
        <radialGradient id="derrame2" cx="0.5" cy="0.05" r="0.95"><stop offset="0" stopColor="#ffc670" stopOpacity="0.75" /><stop offset="0.35" stopColor="#d9893f" stopOpacity="0.25" /><stop offset="1" stopColor="#d9893f" stopOpacity="0" /></radialGradient>
        <linearGradient id="sombraPe" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#060405" stopOpacity="0.55" /><stop offset="1" stopColor="#060405" stopOpacity="0.85" /></linearGradient>
        <linearGradient id="luar2" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#9fb8ef" stopOpacity="0.42" /><stop offset="1" stopColor="#9fb8ef" stopOpacity="0.12" /></linearGradient>
        <radialGradient id="brilhoPorta" cx="0.5" cy="1" r="0.8"><stop offset="0" stopColor="#ffb560" stopOpacity="0.22" /><stop offset="1" stopColor="#ffb560" stopOpacity="0" /></radialGradient>
        <filter id="reboco" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="4" /><feColorMatrix values="0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.55  0 0 0 0.9 -0.35" /></filter>
        <linearGradient id="oclusao" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#000" stopOpacity="0.65" /><stop offset="1" stopColor="#000" stopOpacity="0" /></linearGradient>
        <filter id="suave"><feGaussianBlur stdDeviation="1.2" /></filter>
      </defs>
      <rect width={cam.W} height={cam.H} fill="#07080c" />
      {parede([P(xE, teto, zFundo), P(xD, teto, zFundo), P(xD, 0, zFundo), P(xE, 0, zFundo)], 'url(#fundo2)', 'f')}
      {parede([P(xE, teto, zFrente), P(xE, teto, zFundo), P(xE, 0, zFundo), P(xE, 0, zFrente)], 'url(#ladoE2)', 'e')}
      {parede([P(xD, teto, zFundo), P(xD, teto, zFrente), P(xD, 0, zFrente), P(xD, 0, zFundo)], 'url(#ladoD2)', 'd')}
      {parede([P(xE, teto, zFrente), P(xD, teto, zFrente), P(xD, teto, zFundo), P(xE, teto, zFundo)], '#0b0d13', 't')}
      {/* listras sutis do papel de parede no fundo */}
      {Array.from({ length: 30 }, (_, i) => pg([P(xE + i * 30, teto, zFundo - 0.1), P(xE + i * 30 + 1.5, teto, zFundo - 0.1), P(xE + i * 30 + 1.5, 0, zFundo - 0.1), P(xE + i * 30, 0, zFundo - 0.1)], '#000', { opacity: 0.12 }, `li${i}`))}
      {piso}
      {/* tapete */}
      {pg([P(-170, -0.3, -60), P(150, -0.3, -60), P(150, -0.3, 170), P(-170, -0.3, 170)], '#3b1c1f', { opacity: 0.9 }, 'tap')}
      {[0, 1, 2, 3].map((i) => pg([P(-160, -0.4, -50 + i * 60), P(140, -0.4, -50 + i * 60), P(140, -0.4, -44 + i * 60), P(-160, -0.4, -44 + i * 60)], '#56292b', { opacity: 0.7 }, `tl${i}`))}
      {/* rodapés */}
      {parede([P(xE, -9, zFundo - 0.2), P(xD, -9, zFundo - 0.2), P(xD, 0, zFundo - 0.2), P(xE, 0, zFundo - 0.2)], '#0e1018', 'r1')}
      {/* oclusão: cantos escurecem */}
      {pg([P(xE, 0, zFundo - 45), P(xD, 0, zFundo - 45), P(xD, 0, zFundo), P(xE, 0, zFundo)], 'url(#oclusao)', {}, 'oc')}
      {/* janela e luar */}
      {parede([P(xD - 0.4, JANELA.y0, JANELA.z1), P(xD - 0.4, JANELA.y0, JANELA.z0), P(xD - 0.4, JANELA.y1, JANELA.z0), P(xD - 0.4, JANELA.y1, JANELA.z1)], '#7d95c8', 'jan')}
      {parede([P(xD - 0.6, JANELA.y0, 203), P(xD - 0.6, JANELA.y0, 206), P(xD - 0.6, JANELA.y1, 206), P(xD - 0.6, JANELA.y1, 203)], '#0b0d13', 'jv')}
      {parede([P(xD - 0.6, -151, JANELA.z0), P(xD - 0.6, -151, JANELA.z1), P(xD - 0.6, -148, JANELA.z1), P(xD - 0.6, -148, JANELA.z0)], '#0b0d13', 'jh')}
      {pg(mancha, 'url(#luar2)', {}, 'mancha')}
      {pg([caixilhoV[0], { ...caixilhoV[0], z: caixilhoV[0].z + 4 }, { ...caixilhoV[1], z: caixilhoV[1].z + 4 }, caixilhoV[1]], '#07080c', { opacity: 0.5 }, 'cv')}
      {pg([caixilhoH[0], caixilhoH[1], { ...caixilhoH[1], x: caixilhoH[1].x + 5 }, { ...caixilhoH[0], x: caixilhoH[0].x + 5 }], '#07080c', { opacity: 0.5 }, 'ch')}
      {pg([jan[0], jan[1], mancha[1], mancha[0]], '#b9cdf7', { opacity: 0.05 }, 'fx1')}
      {pg([jan[3], jan[2], mancha[2], mancha[3]], '#b9cdf7', { opacity: 0.05 }, 'fx2')}
      {pg([jan[0], jan[3], mancha[3], mancha[0]], '#b9cdf7', { opacity: 0.04 }, 'fx3')}
      {/* porta de entrada */}
      {parede([P(x0 - 9, -alt - 9, zFundo - 0.2), P(x1 + 9, -alt - 9, zFundo - 0.2), P(x1 + 9, 0, zFundo - 0.2), P(x0 - 9, 0, zFundo - 0.2)], '#120e0e', 'bat')}
      {parede([P(x0, -alt, zFundo - 0.4), P(x1, -alt, zFundo - 0.4), P(x1, -2.4, zFundo - 0.4), P(x0, -2.4, zFundo - 0.4)], '#2a201f', 'fol')}
      {parede([P(x0 + 10, -alt + 14, zFundo - 0.5), P(x1 - 10, -alt + 14, zFundo - 0.5), P(x1 - 10, -118, zFundo - 0.5), P(x0 + 10, -118, zFundo - 0.5)], '#241b1a', 'pa1')}
      {parede([P(x0 + 10, -104, zFundo - 0.5), P(x1 - 10, -104, zFundo - 0.5), P(x1 - 10, -14, zFundo - 0.5), P(x0 + 10, -14, zFundo - 0.5)], '#241b1a', 'pa2')}
      {pg([P(x0, -40, zFundo - 0.45), P(x1, -40, zFundo - 0.45), P(x1, -2.4, zFundo - 0.45), P(x0, -2.4, zFundo - 0.45)], 'url(#brilhoPorta)', { opacity: corredor }, 'bp')}
      {(() => { const q = proj(cam, P(x1 - 12, -100, zFundo - 1)); return <g><ellipse cx={q.x} cy={q.y} rx={3.4 * q.s} ry={3 * q.s} fill="#6e5c40" /><ellipse cx={q.x - 0.8 * q.s} cy={q.y - 0.8 * q.s} rx={1.2 * q.s} ry={1 * q.s} fill="#c7ad7d" opacity={0.6} /></g>; })()}
      {(() => { const q = proj(cam, P((x0 + x1) / 2, -155, zFundo - 1)); return <g><circle cx={q.x} cy={q.y} r={1.6 * q.s} fill="#1a1414" /><circle cx={q.x} cy={q.y} r={0.9 * q.s} fill="#ffd38c" opacity={0.7 * corredor} /></g>; })()}
      {parede([P(x0 - 32, -114, zFundo - 0.3), P(x0 - 22, -114, zFundo - 0.3), P(x0 - 22, -100, zFundo - 0.3), P(x0 - 32, -100, zFundo - 0.3)], '#3c4150', 'int')}
      {foto}
      {/* gancho da chave */}
      {(() => { const q = proj(cam, P(222, -138, zFundo - 0.6)); return <rect x={q.x - 2 * q.s} y={q.y - 1.5 * q.s} width={4 * q.s} height={2 * q.s} fill="#5a5a5a" />; })()}
      {chave}
      {/* luz do corredor vazando pelo vão */}
      {vao}
      {/* luminária do teto, apagada */}
      {(() => { const a = proj(cam, P(0, -270, 60)), b = proj(cam, P(0, -235, 60)); return <g><line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#05060a" strokeWidth={0.6 * b.s} />{pg(discoChao(cam, 0, 60, 22, 22, -235, 20), '#0d0f15', {}, 'lum')}</g>; })()}
      {sombraAtor}
      {ordem.map((o) => o.el)}
      {/* standby vermelho: a única cor de perigo */}
      {led.prof > 30 && <g><circle cx={led.x} cy={led.y} r={0.9 * led.s} fill="#ff2a3a" /><circle cx={led.x} cy={led.y} r={5 * led.s} fill="#ff2a3a" opacity={0.12} filter="url(#suave)" /></g>}
      {poeira}
      {/* textura de reboco e grão do ambiente (procedural) */}
      <rect width={cam.W} height={cam.H} filter="url(#reboco)" opacity={0.07} style={{ mixBlendMode: 'overlay' }} />
    </svg>
  );
};
