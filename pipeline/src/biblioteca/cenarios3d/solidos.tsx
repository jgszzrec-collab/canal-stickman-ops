import React from 'react';
import { Cam, V3, paraCam, proj, PERTO } from './motor3d';

// ---------------------------------------------------------------------------
// Sólidos com volume para os cenários 3D (substituem as "caixas de papelão").
// - Malhas fechadas geradas em código: bloco arredondado (Minkowski caixa + esfera), esfera/almofada,
//   torno (perfil girado: pés de cama, abajur, maçaneta, relógio) e prisma (tampo recortado).
// - Sombreamento de desenho animado (cel shading em 3 faixas + um pouco de gradiente contínuo),
//   luz principal (lua), luz de preenchimento (corredor/abajur), brilho especular por material.
// - Contorno só na silhueta (fecho convexo) e nas quinas vivas: o objeto lê como desenho,
//   não como arame de caixas.
// - Cada sólido tem volume (caixa envolvente no mundo) usado pela ordenação espacial em ordem.ts.
// 1 unidade = 1 cm, y para baixo.
// ---------------------------------------------------------------------------
export type RGB = [number, number, number];
export type Vol = { min: V3; max: V3 };
export type Material = 'madeira' | 'tecido' | 'metal' | 'plastico' | 'pintura' | 'pele' | 'ceramica' | 'papel';
export type Malha = { v: V3[]; f: number[][] };
export type Solido = {
  malha: Malha; cor: RGB; mat?: Material; id?: string;
  contorno?: number;        // espessura do contorno da silhueta (px a 1 m); 0 = sem contorno
  quinas?: boolean;         // desenha quinas vivas (ângulo > 40°)
  apoio?: number | null;    // y do plano onde está apoiado: desenha sombra de contato (null = sem sombra)
  sombraR?: number;         // folga da sombra de contato (cm)
  op?: number;
  emissivo?: number;        // 0..1 (cúpula acesa, tela)
};
export type Luzes = { chave: V3; corChave: RGB; preench: V3; corPreench: RGB; amb: number };

const P = (x: number, y: number, z: number): V3 => ({ x, y, z });
const sub = (a: V3, b: V3) => P(a.x - b.x, a.y - b.y, a.z - b.z);
const cross = (a: V3, b: V3) => P(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
const dot = (a: V3, b: V3) => a.x * b.x + a.y * b.y + a.z * b.z;
export const normV = (v: V3) => { const n = Math.hypot(v.x, v.y, v.z) || 1; return P(v.x / n, v.y / n, v.z / n); };

// ----------------------------- construtores -----------------------------
const cacheMalha = new Map<string, Malha>();
// toda malha sai com as normais para fora (teste pelo centro: as malhas geradas aqui são convexas
// ou quase), assim o descarte de faces de costas funciona para qualquer construtor
const orientar = (m: Malha): Malha => {
  const c = P(0, 0, 0); m.v.forEach((p) => { c.x += p.x / m.v.length; c.y += p.y / m.v.length; c.z += p.z / m.v.length; });
  return { v: m.v, f: m.f.map((fc) => { let fx = 0, fy = 0, fz = 0; for (const i of fc) { fx += m.v[i].x / fc.length; fy += m.v[i].y / fc.length; fz += m.v[i].z / fc.length; } return dot(nrmFace(m.v, fc), P(fx - c.x, fy - c.y, fz - c.z)) < 0 ? [...fc].reverse() : fc; }) };
};
const memo = (k: string, f: () => Malha) => { let m = cacheMalha.get(k); if (!m) { m = orientar(f()); cacheMalha.set(k, m); } return m; };

// grade lat-long de esfera; os anéis nunca caem em 0/90/180/270 graus, então o mapeamento
// "núcleo + r * normal" do bloco arredondado gera faces planas inteiras entre os anéis vizinhos.
const esferaUV = (nLat: number, nLon: number) => {
  const v: V3[] = [], f: number[][] = [];
  v.push(P(0, -1, 0));
  for (let i = 0; i < nLat; i++) {
    const th = Math.PI * (i + 0.5) / nLat; // 0 = topo (y = -1)
    for (let j = 0; j < nLon; j++) { const ph = 2 * Math.PI * (j + 0.5) / nLon; v.push(P(Math.sin(th) * Math.cos(ph), -Math.cos(th), Math.sin(th) * Math.sin(ph))); }
  }
  v.push(P(0, 1, 0));
  const id = (i: number, j: number) => 1 + i * nLon + ((j + nLon) % nLon);
  for (let j = 0; j < nLon; j++) f.push([0, id(0, j + 1), id(0, j)]);
  for (let i = 0; i < nLat - 1; i++) for (let j = 0; j < nLon; j++) f.push([id(i, j), id(i, j + 1), id(i + 1, j + 1), id(i + 1, j)]);
  const fim = v.length - 1;
  for (let j = 0; j < nLon; j++) f.push([fim, id(nLat - 1, j), id(nLat - 1, j + 1)]);
  return { v, f };
};

// bloco com cantos arredondados de raio r (r pequeno = quina chanfrada; r = metade = almofada)
export const bloco = (min: V3, max: V3, r = 1.2, seg = 4): Malha => {
  const k = `b${min.x},${min.y},${min.z},${max.x},${max.y},${max.z},${r},${seg}`;
  return memo(k, () => {
    const c = P((min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2);
    const h = P((max.x - min.x) / 2, (max.y - min.y) / 2, (max.z - min.z) / 2);
    const rr = Math.max(0.01, Math.min(r, h.x, h.y, h.z));
    const e = esferaUV(2 * seg, 4 * seg);
    const v = e.v.map((n) => P(c.x + Math.sign(n.x || 1e-9) * (h.x - rr) + rr * n.x, c.y + Math.sign(n.y || 1e-9) * (h.y - rr) + rr * n.y, c.z + Math.sign(n.z || 1e-9) * (h.z - rr) + rr * n.z));
    return { v, f: e.f };
  });
};

// almofada/travesseiro: bloco arredondado com as faces grandes estufadas e os cantos beliscados
export const almofada = (min: V3, max: V3, estufa = 0.35, seg = 6): Malha => {
  const k = `a${min.x},${min.y},${min.z},${max.x},${max.y},${max.z},${estufa},${seg}`;
  return memo(k, () => {
    const c = P((min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2);
    const h = P((max.x - min.x) / 2, (max.y - min.y) / 2, (max.z - min.z) / 2);
    const e = esferaUV(2 * seg, 4 * seg);
    const ex = 0.25; // superelipsoide quase retangular
    const se = (u: number) => Math.sign(u) * Math.pow(Math.abs(u), ex);
    const v = e.v.map((n) => {
      const x = se(n.x), z = se(n.z), y = Math.sign(n.y) * Math.pow(Math.abs(n.y), 0.8);
      const miolo = (1 - Math.abs(x) ** 4) * (1 - Math.abs(z) ** 4); // estufa no meio, belisca nos cantos
      return P(c.x + h.x * x, c.y + h.y * y * (0.45 + estufa * 1.6 * miolo), c.z + h.z * z);
    });
    return { v, f: e.f };
  });
};

export const esfera = (c: V3, r: V3 | number, seg = 6): Malha => {
  const rv = typeof r === 'number' ? P(r, r, r) : r;
  return memo(`e${c.x},${c.y},${c.z},${rv.x},${rv.y},${rv.z},${seg}`, () => {
    const e = esferaUV(2 * seg, 4 * seg);
    return { v: e.v.map((n) => P(c.x + n.x * rv.x, c.y + n.y * rv.y, c.z + n.z * rv.z)), f: e.f };
  });
};

// torno: perfil [y, raio] de cima para baixo, girado em volta do eixo vertical (ou deitado em x/z)
export const torno = (base: V3, perfil: Array<[number, number]>, seg = 16, eixo: 'y' | 'x' | 'z' = 'y', rz = 1): Malha => {
  return memo(`t${base.x},${base.y},${base.z},${JSON.stringify(perfil)},${seg},${eixo},${rz}`, () => {
    const v: V3[] = [], f: number[][] = [];
    const n = perfil.length;
    const pos = (a: number, r: number, b: number) => {
      const ca = Math.cos(b) * r, sa = Math.sin(b) * r * rz;
      if (eixo === 'y') return P(base.x + ca, base.y + a, base.z + sa);
      if (eixo === 'x') return P(base.x + a, base.y + ca, base.z + sa);
      return P(base.x + ca, base.y + sa, base.z + a);
    };
    for (const [a, r] of perfil) for (let j = 0; j < seg; j++) v.push(pos(a, r, (2 * Math.PI * (j + 0.5)) / seg));
    const id = (i: number, j: number) => i * seg + ((j + seg) % seg);
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) f.push([id(i, j), id(i, j + 1), id(i + 1, j + 1), id(i + 1, j)]);
    // tampas
    const topo: number[] = [], fundo: number[] = [];
    for (let j = 0; j < seg; j++) { topo.push(id(0, seg - 1 - j)); fundo.push(id(n - 1, j)); }
    if (perfil[0][1] > 0.01) f.push(topo);
    if (perfil[n - 1][1] > 0.01) f.push(fundo);
    // orientação: normais para fora (o perfil vai do topo para a base)
    const c = P(0, 0, 0); v.forEach((p) => { c.x += p.x / v.length; c.y += p.y / v.length; c.z += p.z / v.length; });
    return { v, f: f.map((fc) => (dot(nrmFace(v, fc), sub(v[fc[0]], c)) < 0 ? [...fc].reverse() : fc)) };
  });
};

// prisma vertical a partir de um contorno no plano xz (anti-horário visto de cima)
export const prisma = (pts: Array<[number, number]>, y0: number, y1: number): Malha => {
  return memo(`p${JSON.stringify(pts)},${y0},${y1}`, () => {
    const n = pts.length, v: V3[] = [];
    pts.forEach(([x, z]) => v.push(P(x, y0, z)));
    pts.forEach(([x, z]) => v.push(P(x, y1, z)));
    const f: number[][] = [];
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; f.push([i, j, n + j, n + i]); }
    f.push(Array.from({ length: n }, (_, i) => i));
    f.push(Array.from({ length: n }, (_, i) => 2 * n - 1 - i));
    const c = P(0, 0, 0); v.forEach((p) => { c.x += p.x / v.length; c.y += p.y / v.length; c.z += p.z / v.length; });
    return { v, f: f.map((fc) => (dot(nrmFace(v, fc), sub(v[fc[0]], c)) < 0 ? [...fc].reverse() : fc)) };
  });
};

// gira uma malha em volta de um eixo vertical que passa por (px, pz) — porta na dobradiça, cadeira virada
export const girarY = (m: Malha, px: number, pz: number, ang: number): Malha => {
  if (!ang) return m;
  const co = Math.cos(ang), si = Math.sin(ang);
  return { f: m.f, v: m.v.map((p) => { const dx = p.x - px, dz = p.z - pz; return P(px + dx * co - dz * si, p.y, pz + dx * si + dz * co); }) };
};
export const mover = (m: Malha, d: V3): Malha => ({ f: m.f, v: m.v.map((p) => P(p.x + d.x, p.y + d.y, p.z + d.z)) });
// deformação livre (ondas do cobertor caído, etc.)
export const deformar = (m: Malha, fn: (p: V3) => V3): Malha => ({ f: m.f, v: m.v.map(fn) });

// normal de Newell (robusta para polígonos quase degenerados)
const nrmFace = (v: V3[], fc: number[]) => {
  let nx = 0, ny = 0, nz = 0;
  for (let i = 0; i < fc.length; i++) { const a = v[fc[i]], b = v[fc[(i + 1) % fc.length]]; nx += (a.y - b.y) * (a.z + b.z); ny += (a.z - b.z) * (a.x + b.x); nz += (a.x - b.x) * (a.y + b.y); }
  return normV(P(nx, ny, nz));
};

export const volDe = (m: Malha): Vol => {
  const min = P(Infinity, Infinity, Infinity), max = P(-Infinity, -Infinity, -Infinity);
  for (const p of m.v) { min.x = Math.min(min.x, p.x); min.y = Math.min(min.y, p.y); min.z = Math.min(min.z, p.z); max.x = Math.max(max.x, p.x); max.y = Math.max(max.y, p.y); max.z = Math.max(max.z, p.z); }
  return { min, max };
};

// ----------------------------- sombreamento -----------------------------
const MAT: Record<Material, { spec: number; brilho: number; faixas: number; rim: number }> = {
  madeira: { spec: 0.12, brilho: 18, faixas: 0.75, rim: 0.12 },
  tecido: { spec: 0.0, brilho: 1, faixas: 0.6, rim: 0.2 },
  metal: { spec: 0.75, brilho: 40, faixas: 0.9, rim: 0.3 },
  plastico: { spec: 0.35, brilho: 30, faixas: 0.85, rim: 0.15 },
  pintura: { spec: 0.05, brilho: 10, faixas: 0.7, rim: 0.08 },
  pele: { spec: 0.1, brilho: 12, faixas: 0.75, rim: 0.25 },
  ceramica: { spec: 0.55, brilho: 36, faixas: 0.85, rim: 0.12 },
  papel: { spec: 0.0, brilho: 1, faixas: 0.5, rim: 0.05 },
};
const faixa = (l: number, k: number) => {
  // cel shading: 3 faixas (sombra, meio-tom, luz) com transição curta, misturado ao contínuo
  const s = (a: number, b: number, x: number) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
  const cel = 0.5 * s(0.08, 0.16, l) + 0.5 * s(0.5, 0.58, l);
  return k * cel + (1 - k) * l;
};
export const LUZES_PADRAO: Luzes = { chave: normV(P(-0.7, 0.45, 0.35)), corChave: [1, 1, 1], preench: normV(P(0.6, 0.3, -0.5)), corPreench: [0.35, 0.33, 0.4], amb: 0.42 };

const sombrear = (cor: RGB, n: V3, vista: V3, mat: Material, L: Luzes, emiss = 0): RGB => {
  const m = MAT[mat];
  const lk = Math.max(0, -dot(n, L.chave));
  const lp = Math.max(0, -dot(n, L.preench));
  const k = faixa(lk, m.faixas);
  // especular (Blinn) em degrau suave, que é como o desenho animado marca o brilho
  const hlf = normV(P(-L.chave.x - vista.x, -L.chave.y - vista.y, -L.chave.z - vista.z));
  const sp = m.spec > 0 ? m.spec * (Math.pow(Math.max(0, dot(n, hlf)), m.brilho) > 0.45 ? 1 : 0) * Math.min(1, lk * 3) : 0;
  // luz de recorte: faces quase de perfil para a câmera ganham uma borda clara do lado da luz
  const rim = m.rim * Math.pow(1 - Math.abs(dot(n, vista)), 3) * (lk > 0 ? 1 : 0.3);
  const ch = (i: 0 | 1 | 2) => cor[i] * (L.amb + 0.75 * k * L.corChave[i] + 0.5 * lp * L.corPreench[i] + emiss) + 255 * (sp * L.corChave[i] * 0.55 + rim * 0.35 * L.corChave[i]);
  return [ch(0), ch(1), ch(2)];
};
const hex = (c: RGB) => `rgb(${Math.round(Math.min(255, Math.max(0, c[0])))},${Math.round(Math.min(255, Math.max(0, c[1])))},${Math.round(Math.min(255, Math.max(0, c[2])))})`;

// fecho convexo 2D (cadeia monótona)
export const fecho = (pts: Array<{ x: number; y: number }>) => {
  const p = [...pts].sort((a, b) => a.x - b.x || a.y - b.y);
  if (p.length < 3) return p;
  const cr = (o: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lo: typeof p = [], hi: typeof p = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (hi.length >= 2 && cr(hi[hi.length - 2], hi[hi.length - 1], q) <= 0) hi.pop(); hi.push(q); }
  return [...lo.slice(0, -1), ...hi.slice(0, -1)];
};

// recorte de polígono no plano próximo, já projetado
const projPoli = (c: Cam, pts: V3[]) => {
  const cs = pts.map((p) => paraCam(c, p));
  const out: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < cs.length; i++) {
    const a = cs[i], b = cs[(i + 1) % cs.length];
    const da = a.z - PERTO, db = b.z - PERTO;
    const pr = (q: V3) => { const s = c.focal / Math.max(PERTO, q.z); return { x: c.W / 2 + q.x * s, y: c.horizonte + q.y * s }; };
    if (da >= 0) out.push(pr(a));
    if (da * db < 0) { const u = da / (da - db); out.push(pr(P(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, a.z + (b.z - a.z) * u))); }
  }
  return out;
};
const pts2 = (q: Array<{ x: number; y: number }>) => q.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

// desenha um sólido: sombra de contato, contorno da silhueta, faces (pintor interno) e quinas
export const DesenhaSolido: React.FC<{ cam: Cam; s: Solido; luzes: Luzes; idSombra: string }> = ({ cam, s, luzes, idSombra }) => {
  const { v, f } = s.malha;
  const mat = s.mat ?? 'pintura';
  const visiveis: Array<{ pts: Array<{ x: number; y: number }>; cor: string; prof: number; fc: number[]; n: V3 }> = [];
  for (const fc of f) {
    const n = nrmFace(v, fc);
    const p0 = v[fc[0]];
    const olho = sub(p0, P(cam.x, cam.y, cam.z));
    if (dot(n, olho) >= 0) continue; // de costas
    const pr = projPoli(cam, fc.map((i) => v[i]));
    if (pr.length < 3) continue;
    let cz = 0; for (const i of fc) cz += paraCam(cam, v[i]).z; cz /= fc.length;
    visiveis.push({ pts: pr, cor: hex(sombrear(s.cor, n, normV(olho), mat, luzes, s.emissivo ?? 0)), prof: cz, fc, n });
  }
  if (!visiveis.length) return null;
  visiveis.sort((a, b) => b.prof - a.prof);
  const todos = visiveis.flatMap((q) => q.pts);
  // cor média (por área na tela) preenche a silhueta por baixo das faces: as emendas não mostram o fundo
  const area = (q: Array<{ x: number; y: number }>) => Math.abs(q.reduce((a, p, i) => { const r = q[(i + 1) % q.length]; return a + p.x * r.y - r.x * p.y; }, 0)) / 2;
  let maior = visiveis[0], am = -1;
  for (const q of visiveis) { const a = area(q.pts); if (a > am) { am = a; maior = q; } }
  const medio = maior.cor;
  const h = fecho(todos);
  const ref = proj(cam, P((s.malha.v[0].x), s.malha.v[0].y, s.malha.v[0].z));
  const esc = Math.min(3.2, Math.max(0.9, (s.contorno ?? 1) * ref.s * 1.1));
  // sombra de contato: elipse macia no plano de apoio, um pouco maior que a pegada
  let sombra: React.ReactNode = null;
  if (s.apoio !== undefined && s.apoio !== null) {
    const vol = volDe(s.malha), fol = s.sombraR ?? 6;
    const cx = (vol.min.x + vol.max.x) / 2, cz = (vol.min.z + vol.max.z) / 2, rx = (vol.max.x - vol.min.x) / 2 + fol, rz = (vol.max.z - vol.min.z) / 2 + fol;
    const n = 20, el: V3[] = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; const c = Math.cos(a), si = Math.sin(a); const sx = Math.sign(c) * Math.pow(Math.abs(c), 0.5), sz = Math.sign(si) * Math.pow(Math.abs(si), 0.5); el.push(P(cx + sx * rx, s.apoio - 0.15, cz + sz * rz)); }
    const pp = projPoli(cam, el);
    if (pp.length > 2) sombra = <polygon points={pts2(pp)} fill={`url(#${idSombra})`} />;
  }
  const quinas: React.ReactNode[] = [];
  if (s.quinas !== false) {
    // arestas entre duas faces visíveis com dobra forte
    const mapa = new Map<string, { n: V3; a: number; b: number }>();
    for (const q of visiveis) for (let i = 0; i < q.fc.length; i++) {
      const a = q.fc[i], b = q.fc[(i + 1) % q.fc.length];
      const k = a < b ? `${a}_${b}` : `${b}_${a}`;
      const o = mapa.get(k);
      if (!o) mapa.set(k, { n: q.n, a, b });
      else if (dot(o.n, q.n) < 0.75) {
        const pa = proj(cam, v[a]), pb = proj(cam, v[b]);
        if (pa.prof > PERTO && pb.prof > PERTO) quinas.push(<line key={k} x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y} stroke="#0a0b10" strokeWidth={esc * 0.45} strokeOpacity={0.55} strokeLinecap="round" />);
      }
    }
  }
  return (
    <g opacity={s.op}>
      {sombra}
      {h.length > 2 && <polygon points={pts2(h)} fill={medio} stroke={(s.contorno ?? 1) > 0 ? '#07080c' : medio} strokeWidth={(s.contorno ?? 1) > 0 ? esc * 2 : 1} strokeLinejoin="round" />}
      {visiveis.map((q, i) => <polygon key={i} points={pts2(q.pts)} fill={q.cor} stroke={q.cor} strokeWidth={1.1} strokeLinejoin="round" />)}
      {quinas}
    </g>
  );
};
