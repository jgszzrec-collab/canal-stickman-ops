import React from 'react';
import { Cam, V3, poli, proj, caixa, rgb, semente } from './motor3d';

// ---------------------------------------------------------------------------
// Cenário 3D (Criador de cenário): posto 24h de estrada, de madrugada. EP001 "Regra 4".
// 1 unidade = 1 cm, y para baixo (chão em y = 0).
// Loja de conveniência em z < 0 (vitrine em z = 0, balcão logo atrás).
// Pátio em z > 0: cobertura com luz fria, 4 bombas em fila (a 3 com placa vermelha),
// carro parado entre a loja e a bomba 3, de lado para a vitrine (janela do motorista virada pra loja).
// Luz motivada: lâmpadas frias da cobertura, faróis do carro, luz amarelada da loja. O resto é breu.
// ---------------------------------------------------------------------------
export const POSTO = {
  vitrineZ: 0, lojaFundo: -520, lojaE: -420, lojaD: 420, lojaTeto: -290,
  balcao: { x0: -170, x1: 170, z0: -150, z1: -85, alt: 100 },
  cobertura: { x0: -760, x1: 760, z0: 420, z1: 1350, y: -470, esp: 70 },
  bombasX: [-480, -160, 160, 480], bombaZ: 940, bomba: { larg: 72, prof: 46, alt: 178 },
  carro: { x0: 60, x1: 500, z0: 690, z1: 865 },
};
const P = (x: number, y: number, z: number): V3 => ({ x, y, z });
const LUZ_COB: V3 = { x: 0.15, y: 0.95, z: -0.25 }; // luz de cima (cobertura)

export type PostoProps = {
  cam: Cam; t: number;
  carro: number;        // 0..1: chegada do carro (1 = parado na bomba 3)
  bico: number;         // 0..1: o bico sai do gancho sozinho
  litros: number;       // valor no visor da bomba 3
  fantasma: boolean;    // alguém no volante (só aparece na câmera de segurança)
  papelNovo: number;    // 0..1: o segundo papel no balcão
  rostoFantasma?: string;
  frentista?: React.ReactNode; profFrentista?: number;
  motoristaNode?: React.ReactNode;
};

// mapeia um retângulo local (0..w, 0..h) para um quadrilátero no mundo (afim, bom para objetos pequenos)
export const matriz = (cam: Cam, o: V3, ux: V3, vy: V3, w: number, h: number) => {
  const a = proj(cam, o), b = proj(cam, { x: o.x + ux.x, y: o.y + ux.y, z: o.z + ux.z }), c = proj(cam, { x: o.x + vy.x, y: o.y + vy.y, z: o.z + vy.z });
  return { m: `matrix(${(b.x - a.x) / w} ${(b.y - a.y) / w} ${(c.x - a.x) / h} ${(c.y - a.y) / h} ${a.x} ${a.y})`, vis: a.prof > 6 && b.prof > 6 && c.prof > 6 };
};

export const Papel: React.FC<{ nova?: boolean }> = ({ nova }) => (
  // folha de caderno 210 x 300 (unidades locais), regras escritas à mão
  <g>
    <rect x={0} y={0} width={210} height={300} fill="#e9e2cf" />
    {Array.from({ length: 13 }, (_, i) => <line key={i} x1={0} x2={210} y1={42 + i * 20} y2={42 + i * 20} stroke="#9fb0c8" strokeWidth={0.8} opacity={0.6} />)}
    <line x1={26} x2={26} y1={0} y2={300} stroke="#c98a8a" strokeWidth={0.8} opacity={0.7} />
    <g fontFamily="'Comic Sans MS', 'Segoe Print', cursive" fill="#1b2a55" fontSize={12.5} transform={nova ? 'rotate(-1.2 105 150)' : 'rotate(0.8 105 150)'}>
      <text x={34} y={30} fontSize={15} fontWeight={700}>REGRAS DA NOITE</text>
      <text x={34} y={58}>1. Pix de chave sem nome: recuse</text>
      <text x={34} y={78}>2. Rádio chamou seu nome: desligue</text>
      <text x={34} y={98}>3. Farol alto parado: apague a loja</text>
      <text x={34} y={126} fontSize={17} fontWeight={700} fill="#8b0f1c">4. NUNCA ABASTEÇA</text>
      <text x={34} y={146} fontSize={17} fontWeight={700} fill="#8b0f1c">    A BOMBA 3</text>
      <text x={34} y={172}>5. ...</text>
      <text x={34} y={192} opacity={0.5}>6. ...</text>
      <text x={34} y={212} opacity={0.35}>7. ...</text>
    </g>
    <rect x={0} y={0} width={210} height={300} fill="url(#papelSombra)" />
  </g>
);

export const PostoNoite: React.FC<PostoProps> = ({ cam, t, carro, bico, litros, fantasma, papelNovo, frentista, profFrentista = 1e9, motoristaNode }) => {
  const { cobertura: C, carro: K, balcao: B } = POSTO;
  const pg = (pts: V3[], fill: string, extra: Record<string, unknown> = {}, key?: string) => {
    const d = poli(cam, pts);
    return d ? <polygon key={key} points={d} fill={fill} {...extra} /> : null;
  };
  const pisca = 0.9 + 0.1 * Math.sin(t * 13.7) * Math.sin(t * 5.1) - (Math.sin(t * 2.3 + 1) > 0.992 ? 0.6 : 0); // fluorescente cansada
  const obj: Array<{ prof: number; el: React.ReactNode }> = [];
  const add = (c: V3, el: React.ReactNode) => obj.push({ prof: proj(cam, c).prof, el });
  const caixaEl = (min: V3, max: V3, cor: [number, number, number], key: string, luz = LUZ_COB, sw = 1.5) => (
    <g key={key}>{caixa(cam, min, max, cor, { x: -luz.x, y: -luz.y, z: -luz.z }).sort((a, b) => b.prof - a.prof).map((f, i) => pg(f.pts, rgb(f.cor), { stroke: '#07080b', strokeWidth: sw, strokeLinejoin: 'round' }, `${key}${i}`))}</g>
  );

  // ---------------- chão: asfalto do pátio, faixas, poça de luz sob a cobertura ----------------
  const chao: React.ReactNode[] = [];
  chao.push(pg([P(-3000, 0, 0), P(3000, 0, 0), P(3000, 0, 6000), P(-3000, 0, 6000)], '#0d0f14', {}, 'asf'));
  chao.push(pg([P(C.x0 - 200, -0.2, C.z0 - 250), P(C.x1 + 200, -0.2, C.z0 - 250), P(C.x1 + 200, -0.2, C.z1 + 250), P(C.x0 - 200, -0.2, C.z1 + 250)], 'url(#poca)', { opacity: pisca }, 'poca'));
  for (let i = 0; i < 9; i++) chao.push(pg([P(-2400 + i * 600, -0.3, 2600), P(-2100 + i * 600, -0.3, 2600), P(-2100 + i * 600, -0.3, 2640), P(-2400 + i * 600, -0.3, 2640)], '#6d6a5c', { opacity: 0.35 }, `fx${i}`)); // faixa da BR
  chao.push(pg([P(-3000, -0.25, 2400), P(3000, -0.25, 2400), P(3000, -0.25, 2900), P(-3000, -0.25, 2900)], '#090a0e', { opacity: 0.6 }, 'br'));
  // manchas de óleo
  for (let i = 0; i < 6; i++) { const x = -600 + 240 * i + 60 * semente(i), z = 700 + 300 * semente(i * 3); chao.push(pg(Array.from({ length: 14 }, (_, k) => { const a = (k / 14) * 6.283; return P(x + Math.cos(a) * (40 + 25 * semente(i + k)), -0.4, z + Math.sin(a) * (22 + 12 * semente(i * k + 1))); }), '#050608', { opacity: 0.5 }, `ol${i}`)); }
  // ---------------- cobertura ----------------
  const cob = (
    <g key="cob">
      {pg([P(C.x0, C.y, C.z0), P(C.x1, C.y, C.z0), P(C.x1, C.y, C.z1), P(C.x0, C.y, C.z1)], '#1d2230', {}, 'cobB')}
      {[0, 1, 2, 3].map((i) => { const x = C.x0 + 230 + i * 350; return pg([P(x, C.y + 1, C.z0 + 120), P(x + 120, C.y + 1, C.z0 + 120), P(x + 120, C.y + 1, C.z1 - 120), P(x, C.y + 1, C.z1 - 120)], '#eef6ff', { opacity: pisca }, `lamp${i}`); })}
      {pg([P(C.x0, C.y - C.esp, C.z0), P(C.x1, C.y - C.esp, C.z0), P(C.x1, C.y, C.z0), P(C.x0, C.y, C.z0)], '#d9d9d4', {}, 'cobF')}
      {pg([P(C.x0, C.y - C.esp * 0.45, C.z0 - 0.5), P(C.x1, C.y - C.esp * 0.45, C.z0 - 0.5), P(C.x1, C.y - C.esp * 0.15, C.z0 - 0.5), P(C.x0, C.y - C.esp * 0.15, C.z0 - 0.5)], '#9c1b28', {}, 'cobV')}
    </g>
  );
  // pilares
  [-320, 320].forEach((x, i) => add(P(x, -200, 940), caixaEl(P(x - 22, C.y, 918), P(x + 22, 0, 962), [150, 150, 146], `pil${i}`)));
  // ---------------- bombas ----------------
  POSTO.bombasX.forEach((bx, i) => {
    const n = i + 1, { larg, prof, alt } = POSTO.bomba, z0 = POSTO.bombaZ - prof / 2, z1 = POSTO.bombaZ + prof / 2;
    const tres = n === 3;
    const visor = matriz(cam, P(bx - 28, -150, z0 - 0.6), P(56, 0, 0), P(0, 26, 0), 56, 26);
    const placa = matriz(cam, P(bx - 16, -alt - 52, z0 - 0.6), P(32, 0, 0), P(0, 40, 0), 32, 40);
    const valor = tres ? litros : [37.5, 0, 0, 112.4][i];
    const el = (
      <g key={`b${n}`}>
        {caixaEl(P(bx - larg / 2 - 12, -18, z0 - 14), P(bx + larg / 2 + 12, 0, z1 + 14), [120, 118, 112], `ilha${n}`)}
        {caixaEl(P(bx - larg / 2, -alt, z0), P(bx + larg / 2, -18, z1), tres ? [178, 176, 170] : [150, 150, 146], `bo${n}`)}
        {pg([P(bx - larg / 2, -alt + 18, z0 - 0.4), P(bx + larg / 2, -alt + 18, z0 - 0.4), P(bx + larg / 2, -alt + 6, z0 - 0.4), P(bx - larg / 2, -alt + 6, z0 - 0.4)], '#9c1b28', {}, `fx${n}`)}
        {visor.vis && <g transform={visor.m}><rect width={56} height={26} fill="#0a140c" /><text x={53} y={18} fontFamily="'DejaVu Sans Mono', monospace" fontSize={13} fill={tres ? '#ff3b3b' : '#5cff8a'} textAnchor="end" opacity={tres || valor ? 1 : 0.4}>{valor.toFixed(2).replace('.', ',')}</text></g>}
        {placa.vis && <g transform={placa.m}><rect width={32} height={40} rx={3} fill={tres ? '#c41d2e' : '#e8e8e2'} /><text x={16} y={31} textAnchor="middle" fontFamily="Inter, Arial, sans-serif" fontWeight={900} fontSize={30} fill={tres ? '#fff' : '#20232c'}>{n}</text></g>}
        {/* mangueira e bico: o da bomba 3 sai do gancho */}
        {(() => {
          const g = P(bx - larg / 2 - 1, -112, z0 + 10);
          const sol = tres ? bico : 0;
          const ponta = P(g.x - 18 - 55 * sol, g.y + 6 + 40 * sol - 25 * Math.sin(sol * Math.PI), g.z - 10 - 70 * sol);
          const base = proj(cam, P(bx - larg / 2 - 1, -40, z0 + 18)), pp = proj(cam, ponta), pg0 = proj(cam, g);
          if (base.prof < 6 || pp.prof < 6) return null;
          const meio = { x: (base.x + pp.x) / 2 - 30 * pp.s, y: Math.max(base.y, pp.y) + 22 * pp.s };
          return <g>
            <path d={`M${base.x} ${base.y} Q${meio.x} ${meio.y} ${pp.x} ${pp.y}`} stroke="#0b0b0d" strokeWidth={3.2 * pp.s} fill="none" />
            <rect x={pg0.x - 6 * pg0.s} y={pg0.y - 5 * pg0.s} width={7 * pg0.s} height={16 * pg0.s} fill="#2a2c33" />
            <g transform={`translate(${pp.x} ${pp.y}) rotate(${-20 - 50 * sol})`}><rect x={-4 * pp.s} y={-5 * pp.s} width={10 * pp.s} height={24 * pp.s} rx={2 * pp.s} fill={tres ? '#b51f2c' : '#2d6b3c'} /><rect x={-1 * pp.s} y={18 * pp.s} width={4 * pp.s} height={16 * pp.s} fill="#6e6e70" /></g>
            {tres && sol > 0.6 && Array.from({ length: 6 }, (_, k) => { const u = (t * 2.4 + k / 6) % 1; return <circle key={k} cx={pp.x + (6 + 30 * u) * pp.s} cy={pp.y + (30 + 50 * u * u) * pp.s} r={1.4 * pp.s} fill="#c9b27a" opacity={0.7 * (1 - u)} />; })}
          </g>;
        })()}
      </g>
    );
    add(P(bx, -90, POSTO.bombaZ), el);
  });
  // ---------------- carro (chega deslizando em x até parar na bomba 3) ----------------
  if (carro > 0) {
    const dx = (1 - carro) * 1600; // vem da direita
    const x0 = K.x0 + dx, x1 = K.x1 + dx, { z0, z1 } = K;
    const tremor = carro >= 1 ? Math.sin(t * 47) * 0.35 : 0; // motor ligado
    const y = (v: number) => v + tremor;
    const cab = { x0: x0 + 120, x1: x1 - 110, z0: z0 + 14, z1: z1 - 14 };
    const janela = [P(cab.x0 + 14, y(-133), cab.z0 - 0.6), P(cab.x1 - 10, y(-133), cab.z0 - 0.6), P(cab.x1 - 4, y(-82), cab.z0 - 0.6), P(cab.x0 + 4, y(-82), cab.z0 - 0.6)];
    const jd = poli(cam, janela);
    const rodas = [x0 + 85, x1 - 85].map((rx, i) => { const q = proj(cam, P(rx, -30, z0 - 1)); return q.prof > 6 ? <g key={i}><ellipse cx={q.x} cy={q.y} rx={31 * q.s} ry={31 * q.s} fill="#050506" /><ellipse cx={q.x} cy={q.y} rx={15 * q.s} ry={15 * q.s} fill="#55575c" /></g> : null; });
    const farol = proj(cam, P(x0 - 1, y(-60), z0 + 30)), farol2 = proj(cam, P(x0 - 1, y(-60), z1 - 30));
    const escape = proj(cam, P(x1 + 2, y(-22), z1 - 40));
    const el = (
      <g key="carro">
        {pg([P(x0 - 20, -0.5, z0 - 25), P(x1 + 20, -0.5, z0 - 25), P(x1 + 20, -0.5, z1 + 25), P(x0 - 20, -0.5, z1 + 25)], '#000', { opacity: 0.6 }, 'csomb')}
        {/* feixe dos faróis no asfalto */}
        {pg([P(x0, -0.6, z0 + 10), P(x0, -0.6, z1 - 10), P(x0 - 900, -0.6, z1 + 260), P(x0 - 900, -0.6, z0 - 260)], 'url(#feixe)', {}, 'feixe')}
        {caixaEl(P(x0, y(-78), z0), P(x1, y(-26), z1), [58, 64, 78], 'corpo')}
        {caixaEl(P(cab.x0, y(-136), cab.z0), P(cab.x1, y(-78), cab.z1), [46, 51, 63], 'cab')}
        {jd && <clipPath id="clipJanela"><polygon points={jd} /></clipPath>}
        {jd && <g clipPath="url(#clipJanela)">
          <polygon points={jd} fill="#1a1f29" />
          {/* banco do motorista e volante, vistos pela janela */}
          {pg([P(x0 + 228, y(-128), z0 + 95), P(x0 + 250, y(-128), z0 + 95), P(x0 + 262, y(-62), z0 + 95), P(x0 + 238, y(-62), z0 + 95)], '#0b0d12', {}, 'banco')}
          {pg([P(x0 + 226, y(-142), z0 + 94), P(x0 + 244, y(-142), z0 + 94), P(x0 + 246, y(-128), z0 + 94), P(x0 + 228, y(-128), z0 + 94)], '#0b0d12', {}, 'encosto')}
          {(() => { const q = proj(cam, P(x0 + 158, y(-100), z0 + 70)); return q.prof > 6 ? <ellipse cx={q.x} cy={q.y} rx={5 * q.s} ry={19 * q.s} fill="none" stroke="#06070a" strokeWidth={4 * q.s} transform={`rotate(-18 ${q.x} ${q.y})`} /> : null; })()}
          {fantasma && motoristaNode}
          <polygon points={jd} fill="url(#vidro)" opacity={0.55} />
        </g>}
        {jd && <polygon points={jd} fill="none" stroke="#0a0b0e" strokeWidth={2.5} />}
        {pg([P(x0 + 2, y(-62), z0 - 0.5), P(x1 - 2, y(-62), z0 - 0.5), P(x1 - 2, y(-59), z0 - 0.5), P(x0 + 2, y(-59), z0 - 0.5)], '#2a2f3b', {}, 'friso')}
        {rodas}
        {[farol, farol2].map((f, i) => f.prof > 6 ? <g key={i}><circle cx={f.x} cy={f.y} r={60 * f.s} fill="#fff4d0" opacity={0.18} filter="url(#blur8)" /><ellipse cx={f.x} cy={f.y} rx={6 * f.s} ry={9 * f.s} fill="#fffbe8" /></g> : null)}
        {carro >= 1 && escape.prof > 6 && Array.from({ length: 7 }, (_, k) => { const u = (t * 0.45 + k / 7) % 1; return <circle key={k} cx={escape.x + (20 + 160 * u) * escape.s} cy={escape.y - (10 + 90 * u) * escape.s} r={(10 + 40 * u) * escape.s} fill="#8a93a6" opacity={0.16 * (1 - u)} filter="url(#blur8)" />; })}
      </g>
    );
    add(P((x0 + x1) / 2, -60, z0), el);
  }
  // ---------------- loja: vitrine, balcão, papel, prateleiras ----------------
  const { vitrineZ: VZ, lojaFundo: LF, lojaE: LE, lojaD: LD, lojaTeto: LT } = POSTO;
  const interior = (
    <g key="loja">
      {pg([P(LE, 0, LF), P(LD, 0, LF), P(LD, 0, VZ), P(LE, 0, VZ)], '#2b2a27', {}, 'piso')}
      {Array.from({ length: 14 }, (_, i) => pg([P(LE + i * 60, -0.2, LF), P(LE + i * 60 + 1.5, -0.2, LF), P(LE + i * 60 + 1.5, -0.2, VZ), P(LE + i * 60, -0.2, VZ)], '#1d1c1a', {}, `rj${i}`))}
      {pg([P(LE, LT, LF), P(LD, LT, LF), P(LD, 0, LF), P(LE, 0, LF)], '#3d3a33', {}, 'fundo')}
      {pg([P(LE, LT, VZ), P(LE, LT, LF), P(LE, 0, LF), P(LE, 0, VZ)], '#34322c', {}, 'pE')}
      {pg([P(LD, LT, LF), P(LD, LT, VZ), P(LD, 0, VZ), P(LD, 0, LF)], '#34322c', {}, 'pD')}
      {pg([P(LE, LT, VZ), P(LD, LT, VZ), P(LD, LT, LF), P(LE, LT, LF)], '#1c1b18', {}, 'teto')}
      {pg([P(-80, LT + 1, -300), P(80, LT + 1, -300), P(80, LT + 1, -280), P(-80, LT + 1, -280)], '#fff3cf', { opacity: pisca }, 'lampL')}
      {/* prateleiras com produtos */}
      {[-330, -230].map((x, i) => caixaEl(P(x - 40, -190, LF + 10), P(x + 40, 0, LF + 60), [70, 64, 55], `pr${i}`, LUZ_COB, 1))}
      {Array.from({ length: 24 }, (_, i) => { const x = -365 + (i % 8) * 18, yy = -40 - Math.floor(i / 8) * 55; return pg([P(x, yy - 30, LF + 9), P(x + 14, yy - 30, LF + 9), P(x + 14, yy, LF + 9), P(x, yy, LF + 9)], ['#9c1b28', '#2f5f9a', '#d9b44a', '#3d8a4f'][i % 4], { opacity: 0.85 }, `pd${i}`); })}
      {/* relógio digital na parede do fundo */}
      {(() => { const r = matriz(cam, P(230, -240, LF + 0.5), P(-110, 0, 0), P(0, 44, 0), 110, 44); return r.vis ? <g transform={r.m}><rect width={110} height={44} rx={4} fill="#0b0b0c" /><text x={55} y={33} textAnchor="middle" fontFamily="'DejaVu Sans Mono', monospace" fontWeight={700} fontSize={30} fill="#ff3b3b">{Math.floor(t * 2) % 2 ? '03:00' : '03 00'}</text></g> : null; })()}
      {/* monitor das câmeras atrás do balcão */}
      {caixaEl(P(110, -160, B.z0 - 30), P(165, -118, B.z0 - 24), [20, 20, 22], 'mon', LUZ_COB, 1)}
    </g>
  );
  const balcao = (
    <g key="balcao">
      {caixaEl(P(B.x0, -B.alt, B.z0), P(B.x1, 0, B.z1), [92, 80, 66], 'balc')}
      {pg([P(B.x0, -B.alt - 0.2, B.z0), P(B.x1, -B.alt - 0.2, B.z0), P(B.x1, -B.alt - 0.2, B.z1), P(B.x0, -B.alt - 0.2, B.z1)], '#6b5b49', {}, 'tampo')}
      {/* papel das regras (e o novo, por cima) */}
      {(() => { const r = matriz(cam, P(-60, -B.alt - 0.5, B.z0 + 36), P(21, 0, 0), P(0, 0, -30), 210, 300); return r.vis ? <g transform={r.m}><Papel /></g> : null; })()}
      {papelNovo > 0 && (() => { const r = matriz(cam, P(-50 + 4 * (1 - papelNovo), -B.alt - 0.8, B.z0 + 43), P(20.8, 0, -1.2), P(-1.2, 0, -29.8), 210, 300); return r.vis ? <g transform={r.m} opacity={papelNovo}><Papel nova /></g> : null; })()}
      {/* caneta e maquininha */}
      {caixaEl(P(60, -B.alt - 6, B.z0 + 10), P(90, -B.alt, B.z0 + 30), [30, 30, 34], 'maq', LUZ_COB, 1)}
      {pg([P(-20, -B.alt - 1, B.z0 + 40), P(-4, -B.alt - 1, B.z0 + 26), P(-3, -B.alt - 1, B.z0 + 27.5), P(-19, -B.alt - 1, B.z0 + 41.5)], '#1b2a55', {}, 'caneta')}
    </g>
  );
  const vitrine = (
    <g key="vitrine">
      {pg([P(LE, LT, VZ), P(LD, LT, VZ), P(LD, 0, VZ), P(LE, 0, VZ)], 'url(#reflexo)', { opacity: 0.55 }, 'vidro')}
      {[-420, -210, 0, 210, 420].map((x) => pg([P(x - 5, LT, VZ), P(x + 5, LT, VZ), P(x + 5, 0, VZ), P(x - 5, 0, VZ)], '#101114', {}, `mt${x}`))}
      {pg([P(LE, -40, VZ - 0.3), P(LD, -40, VZ - 0.3), P(LD, 0, VZ - 0.3), P(LE, 0, VZ - 0.3)], '#141416', {}, 'rod')}
      {/* adesivo 24H (de dentro, invertido) */}
      {(() => { const r = matriz(cam, P(-150, -205, VZ - 0.4), P(-100, 0, 0), P(0, 34, 0), 100, 34); return r.vis ? <g transform={r.m}><text x={50} y={28} textAnchor="middle" fontFamily="Inter, Arial" fontWeight={900} fontSize={30} fill="#c41d2e" opacity={0.85}>24H</text></g> : null; })()}
    </g>
  );
  const dentro = cam.z < VZ;
  const ordenados = obj.sort((a, b) => b.prof - a.prof).map((o) => o.el);
  return (
    <svg width={cam.W} height={cam.H} style={{ position: 'absolute' }}>
      <defs>
        <linearGradient id="ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#020306" /><stop offset="1" stopColor="#0b0e18" /></linearGradient>
        <radialGradient id="poca" cx="0.5" cy="0.5" r="0.55"><stop offset="0" stopColor="#bcd2ff" stopOpacity="0.28" /><stop offset="0.7" stopColor="#7d93c4" stopOpacity="0.12" /><stop offset="1" stopColor="#7d93c4" stopOpacity="0" /></radialGradient>
        <linearGradient id="feixe" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fff2c8" stopOpacity="0.38" /><stop offset="1" stopColor="#fff2c8" stopOpacity="0" /></linearGradient>
        <linearGradient id="vidro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3a4358" /><stop offset="0.5" stopColor="#0c0f16" /><stop offset="1" stopColor="#1c2230" /></linearGradient>
        <linearGradient id="reflexo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffe9b0" stopOpacity="0.08" /><stop offset="0.45" stopColor="#ffffff" stopOpacity="0.02" /><stop offset="0.5" stopColor="#ffffff" stopOpacity="0.1" /><stop offset="0.56" stopColor="#ffffff" stopOpacity="0.02" /><stop offset="1" stopColor="#ffe9b0" stopOpacity="0.06" /></linearGradient>
        <linearGradient id="papelSombra" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity="0.25" /></linearGradient>
        <filter id="blur8"><feGaussianBlur stdDeviation="8" /></filter>
      </defs>
      <rect width={cam.W} height={cam.H} fill="url(#ceu)" />
      {/* mata escura no horizonte */}
      {pg([P(-6000, -380, 5800), P(6000, -380, 5800), P(6000, 0, 5800), P(-6000, 0, 5800)], '#05070a', {}, 'mata')}
      {chao}
      {cob}
      {ordenados}
      {dentro && vitrine}
      {dentro && interior}
      {dentro && frentista && profFrentista > (proj(cam, P(0, -50, B.z0)).prof) && frentista}
      {balcao}
      {dentro && frentista && profFrentista <= (proj(cam, P(0, -50, B.z0)).prof) && frentista}
    </svg>
  );
};
