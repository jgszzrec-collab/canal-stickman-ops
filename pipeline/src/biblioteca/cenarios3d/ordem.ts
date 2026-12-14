import { Cam, V3, paraCam, PERTO } from './motor3d';
import type { Vol } from './solidos';

// ---------------------------------------------------------------------------
// Ordenação espacial dos itens da cena (móveis, objetos e personagens).
// Antes: cada item tinha UMA profundidade (centro) e o pintor desenhava do mais longe para o mais perto.
// Isso erra sempre que um objeto comprido (cama, porta) e um pequeno (pé, mão, ursinho) ficam lado a lado:
// o centro da cama está "mais longe" que o pé, mas a ponta da cama está na frente dele, e o pé atravessa.
// Agora: cada item tem uma ÁREA DE OCUPAÇÃO (caixa envolvente no mundo). Para dois itens que se cobrem
// na tela, procura-se um plano dos eixos x/y/z que os separa; quem está do lado da câmera é desenhado
// depois. Isso dá um grafo "A atrás de B" que é ordenado topologicamente (Kahn), com a profundidade
// só como desempate. Itens sem volume caem no critério antigo.
// ---------------------------------------------------------------------------
export type ItemCena = { prof: number; el: React.ReactNode; vol?: Vol; ordem?: number; nome?: string };
type Interno = ItemCena & { caixa: [number, number, number, number] | 'fora' | null; i: number };

const EPS = 0.6; // tolerância de contato (objetos apoiados/encostados)
const eixos = ['x', 'y', 'z'] as const;

// -1: a atrás de b (a primeiro); 1: b atrás de a; 0: indeciso
export const compara = (cam: Cam, a: Vol, b: Vol): number => {
  let voto = 0, conflito = false;
  for (const e of eixos) {
    const c = cam[e];
    let r = 0;
    if (a.max[e] <= b.min[e] + EPS) { if (c >= b.min[e] - EPS) r = -1; else if (c <= a.max[e] + EPS) r = 1; }
    else if (b.max[e] <= a.min[e] + EPS) { if (c >= a.min[e] - EPS) r = 1; else if (c <= b.max[e] + EPS) r = -1; }
    if (r) { if (voto && voto !== r) conflito = true; voto = r; }
  }
  return conflito ? 0 : voto;
};

// retângulo na tela da caixa envolvente, já recortada no plano próximo; 'fora' = inteira atrás da câmera
const caixaTela = (cam: Cam, v: Vol): [number, number, number, number] | 'fora' => {
  const cs: V3[] = [];
  for (const x of [v.min.x, v.max.x]) for (const y of [v.min.y, v.max.y]) for (const z of [v.min.z, v.max.z]) cs.push(paraCam(cam, { x, y, z }));
  const pts: V3[] = cs.filter((q) => q.z >= PERTO);
  if (!pts.length) return 'fora';
  if (pts.length < 8) for (let i = 0; i < 8; i++) for (const bit of [1, 2, 4]) {
    const j = i ^ bit; if (j < i) continue;
    const a = cs[i], b = cs[j], da = a.z - PERTO, db = b.z - PERTO;
    if (da * db < 0) { const u = da / (da - db); pts.push({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: PERTO }); }
  }
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const q of pts) { const s = cam.focal / q.z, px = cam.W / 2 + q.x * s, py = cam.horizonte + q.y * s; x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); }
  if (x1 < -50 || x0 > cam.W + 50 || y1 < -50 || y0 > cam.H + 50) return 'fora'; // fora do quadro: não desenha nem restringe
  return [x0, y0, x1, y1];
};
const cobre = (a: Interno, b: Interno) => {
  if (a.caixa === 'fora' || b.caixa === 'fora') return false;
  return !a.caixa || !b.caixa || !(a.caixa[2] < b.caixa[0] || b.caixa[2] < a.caixa[0] || a.caixa[3] < b.caixa[1] || b.caixa[3] < a.caixa[1]);
};

export const ordenar = (cam: Cam, itens: ItemCena[]): ItemCena[] => {
  // itens inteiramente atrás da câmera ou fora do quadro saem da lista (não desenham e não criam restrições)
  const it: Interno[] = itens.map((o, i) => ({ ...o, i, caixa: o.vol ? caixaTela(cam, o.vol) : null })).filter((o) => o.caixa !== 'fora');
  itens = it;
  const n = itens.length;
  const depois: number[][] = Array.from({ length: n }, () => []);
  const grau = new Array(n).fill(0);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const a = it[i], b = it[j];
    if (a.vol && b.vol) {
      if (!cobre(a, b)) continue;
      // só separação espacial vira restrição; volumes que se interpenetram ficam pela prioridade (profundidade)
      const r = compara(cam, a.vol, b.vol);
      if (r < 0) { depois[i].push(j); grau[j]++; } else if (r > 0) { depois[j].push(i); grau[i]++; }
    } else if (a.prof !== b.prof) {
      // item sem volume: amarrado a todos pela profundidade (senão um móvel "preso" no grafo podia ser desenhado por cima dele)
      if (a.prof > b.prof) { depois[i].push(j); grau[j]++; } else { depois[j].push(i); grau[i]++; }
    }
  }
  // Kahn com prioridade: entre os livres, o mais distante primeiro (itens sem volume entram por profundidade)
  const feito = new Array(n).fill(false), out: ItemCena[] = [];
  for (let k = 0; k < n; k++) {
    let melhor = -1;
    for (let i = 0; i < n; i++) if (!feito[i] && grau[i] === 0 && (melhor < 0 || it[i].prof > it[melhor].prof || (it[i].prof === it[melhor].prof && (it[i].ordem ?? 0) < (it[melhor].ordem ?? 0)))) melhor = i;
    if (melhor < 0) { // ciclo: quebra pelo item com menos pendências (e, empatando, o mais distante)
      for (let i = 0; i < n; i++) if (!feito[i] && (melhor < 0 || grau[i] < grau[melhor] || (grau[i] === grau[melhor] && it[i].prof > it[melhor].prof))) melhor = i;
    }
    feito[melhor] = true; out.push(itens[melhor]);
    for (const j of depois[melhor]) grau[j]--;
  }
  return out;
};
