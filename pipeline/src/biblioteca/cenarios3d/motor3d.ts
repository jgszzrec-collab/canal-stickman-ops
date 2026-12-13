// Motor 3D mínimo em código (sem imagens): câmera virtual que se move no mundo,
// projeção em perspectiva e sombreamento por normal. 1 unidade = 1 cm. y para baixo (chão em y = 0).
export type V3 = { x: number; y: number; z: number };
export type Cam = { x: number; y: number; z: number; focal: number; horizonte: number; W: number; H: number; yaw?: number; pitch?: number };

// ponto do mundo -> espaço da câmera (giro em y = yaw, depois inclinação = pitch)
export const paraCam = (c: Cam, p: V3): V3 => {
  let dx = p.x - c.x, dy = p.y - c.y, dz = p.z - c.z;
  const ya = c.yaw ?? 0, pa = c.pitch ?? 0;
  if (ya) { const co = Math.cos(ya), si = Math.sin(ya); [dx, dz] = [dx * co - dz * si, dx * si + dz * co]; }
  if (pa) { const co = Math.cos(pa), si = Math.sin(pa); [dy, dz] = [dy * co - dz * si, dy * si + dz * co]; }
  return { x: dx, y: dy, z: dz };
};

export const PERTO = 4; // plano de recorte próximo (cm à frente da câmera)

export const proj = (c: Cam, p: V3) => {
  const q = paraCam(c, p);
  const z = Math.max(PERTO, q.z);
  const s = c.focal / z;
  return { x: c.W / 2 + q.x * s, y: c.horizonte + q.y * s, s, prof: q.z };
};
const projC = (c: Cam, q: V3) => { const s = c.focal / Math.max(PERTO, q.z); return { x: c.W / 2 + q.x * s, y: c.horizonte + q.y * s }; };

// polígono no mundo -> pontos de tela (recorta o que fica atrás da câmera)
export const poli = (c: Cam, pts: V3[]) => {
  const cs = pts.map((p) => paraCam(c, p));
  const out: V3[] = [];
  for (let i = 0; i < cs.length; i++) {
    const a = cs[i], b = cs[(i + 1) % cs.length];
    const da = a.z - PERTO, db = b.z - PERTO;
    if (da >= 0) out.push(a);
    if (da * db < 0) {
      const u = da / (da - db);
      out.push({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u });
    }
  }
  if (out.length < 3) return '';
  return out.map((q) => projC(c, q)).map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
};

const norm = (v: V3) => { const n = Math.hypot(v.x, v.y, v.z) || 1; return { x: v.x / n, y: v.y / n, z: v.z / n }; };
export const LUZ_LUA = norm({ x: -0.7, y: 0.45, z: 0.35 }); // luz entrando pela janela da direita

export type Face = { pts: V3[]; cor: [number, number, number]; prof: number; extra?: string };
// caixa (armário, mesa...) com faces visíveis sombreadas
export const caixa = (c: Cam, min: V3, max: V3, cor: [number, number, number], luz = LUZ_LUA): Face[] => {
  const { x: x0, y: y0, z: z0 } = min, { x: x1, y: y1, z: z1 } = max;
  const F: Array<[V3[], V3]> = [
    [[{ x: x0, y: y0, z: z0 }, { x: x1, y: y0, z: z0 }, { x: x1, y: y1, z: z0 }, { x: x0, y: y1, z: z0 }], { x: 0, y: 0, z: -1 }], // frente
    [[{ x: x1, y: y0, z: z0 }, { x: x1, y: y0, z: z1 }, { x: x1, y: y1, z: z1 }, { x: x1, y: y1, z: z0 }], { x: 1, y: 0, z: 0 }], // direita
    [[{ x: x0, y: y0, z: z1 }, { x: x0, y: y0, z: z0 }, { x: x0, y: y1, z: z0 }, { x: x0, y: y1, z: z1 }], { x: -1, y: 0, z: 0 }], // esquerda
    [[{ x: x0, y: y0, z: z1 }, { x: x1, y: y0, z: z1 }, { x: x1, y: y0, z: z0 }, { x: x0, y: y0, z: z0 }], { x: 0, y: -1, z: 0 }], // topo
    [[{ x: x1, y: y0, z: z1 }, { x: x0, y: y0, z: z1 }, { x: x0, y: y1, z: z1 }, { x: x1, y: y1, z: z1 }], { x: 0, y: 0, z: 1 }], // fundo (visto de trás)
    [[{ x: x0, y: y1, z: z0 }, { x: x1, y: y1, z: z0 }, { x: x1, y: y1, z: z1 }, { x: x0, y: y1, z: z1 }], { x: 0, y: 1, z: 0 }], // base (vista de baixo: ex. estrado da cama visto do chão)
  ];
  return F.filter(([pts, n]) => {
    const p = pts[0];
    return n.x * (c.x - p.x) + n.y * (c.y - p.y) + n.z * (c.z - p.z) > 0;
  }).map(([pts, n]) => {
    const l = Math.max(0, -(n.x * luz.x + n.y * luz.y + n.z * luz.z));
    const k = 0.55 + 0.55 * l + (n.y < 0 ? 0.15 : 0);
    const cz = paraCam(c, { x: pts.reduce((s, p) => s + p.x, 0) / 4, y: pts.reduce((s, p) => s + p.y, 0) / 4, z: pts.reduce((s, p) => s + p.z, 0) / 4 }).z;
    return { pts, cor: [cor[0] * k, cor[1] * k, cor[2] * k] as [number, number, number], prof: cz };
  });
};
export const rgb = (c: [number, number, number]) => `rgb(${c.map((v) => Math.round(Math.min(255, v))).join(',')})`;

// círculo/elipse deitado no chão (ou em qualquer plano horizontal y), em perspectiva
export const discoChao = (c: Cam, cx: number, cz: number, rx: number, rz: number, y = 0, n = 28): V3[] =>
  Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return { x: cx + Math.cos(a) * rx, y, z: cz + Math.sin(a) * rz }; });
// gerador pseudoaleatório determinístico (mesmo quadro = mesmo resultado)
export const semente = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
