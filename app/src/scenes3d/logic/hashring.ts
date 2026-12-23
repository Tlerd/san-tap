/** Chia khoá cho node: modulo và consistent hashing với node ảo. */
export type RingMode = 'modulo' | 'ring';
export type VNode = { node: string; pos: number };

/** FNV-1a 32 bit, thêm bước trộn cuối để các chuỗi gần giống nhau rơi xa nhau. */
export function hash32(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/** Vị trí trên vòng, trong [0, 1). */
export const ringPos = (s: string): number => hash32(s) / 0x100000000;

export function buildRing(nodes: string[], vnodes: number): VNode[] {
  const out: VNode[] = [];
  for (const node of nodes) for (let i = 0; i < vnodes; i++) out.push({ node, pos: ringPos(`${node}#${i}`) });
  return out.sort((a, b) => a.pos - b.pos || (a.node < b.node ? -1 : 1));
}

/** Chủ của khoá là node ảo đầu tiên gặp khi đi theo chiều tăng, hết vòng thì quay lại đầu. */
export function ringOwner(ring: VNode[], key: string): string | null {
  if (!ring.length) return null;
  const p = ringPos(key);
  let lo = 0;
  let hi = ring.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (ring[mid].pos < p) lo = mid + 1;
    else hi = mid;
  }
  return ring[lo % ring.length].node;
}

export const moduloOwner = (nodes: string[], key: string): string | null => (nodes.length ? nodes[hash32(key) % nodes.length] : null);

export function assign(mode: RingMode, nodes: string[], vnodes: number, keys: string[]): (string | null)[] {
  if (mode === 'modulo') return keys.map((k) => moduloOwner(nodes, k));
  const ring = buildRing(nodes, vnodes);
  return keys.map((k) => ringOwner(ring, k));
}

export function movedKeys(before: (string | null)[], after: (string | null)[]): number[] {
  const out: number[] = [];
  before.forEach((o, i) => o !== after[i] && out.push(i));
  return out;
}

export function loads(nodes: string[], owners: (string | null)[]): Record<string, number> {
  const out: Record<string, number> = Object.fromEntries(nodes.map((n) => [n, 0]));
  for (const o of owners) if (o !== null && o in out) out[o]++;
  return out;
}
