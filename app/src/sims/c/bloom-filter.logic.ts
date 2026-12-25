export type Filter = { bits: number[]; k: number; added: string[] };

function fnv(s: string, seed: number): number {
  let h = 0x811c9dc5 ^ seed;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/** k positions from two hashes (double hashing). */
export function positions(key: string, m: number, k: number): number[] {
  const a = fnv(key, 0);
  const b = fnv(key, 0x9747b28c) | 1;
  return Array.from({ length: k }, (_, i) => ((a + Math.imul(i, b)) >>> 0) % m);
}

export function build(m: number, k: number, added: string[]): Filter {
  const bits = Array<number>(m).fill(0);
  for (const key of added) for (const p of positions(key, m, k)) bits[p] = 1;
  return { bits, k, added };
}

export const maybe = (f: Filter, key: string) => positions(key, f.bits.length, f.k).every((p) => f.bits[p] === 1);

export const PROBES = 2000;
/** Share of keys that were never added but still answer "maybe". */
export function measured(f: Filter): number {
  let hits = 0;
  for (let i = 0; i < PROBES; i++) if (maybe(f, `khach-la-${i}`)) hits++;
  return hits / PROBES;
}

export const estimate = (m: number, k: number, n: number) => (1 - Math.exp((-k * n) / m)) ** k;

export const POOL = ['an', 'binh', 'chi', 'dung', 'giang', 'ha', 'khanh', 'lan', 'minh', 'nam', 'phuc', 'quan', 'son', 'thao', 'uyen', 'vy'];
export const STRANGERS = Array.from({ length: 300 }, (_, i) => `user${i + 1}`);

export const falsePositive = (f: Filter): string | null => STRANGERS.find((s) => !f.added.includes(s) && maybe(f, s)) ?? null;
