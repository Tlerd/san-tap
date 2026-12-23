import { rng } from './rng.ts';

/** up: takes writes and reads. stale: answers reads but gets no writes (cut off from the writer). down: nothing. */
export type Node = 'up' | 'stale' | 'down';
export type State = { seed: number; versions: number[]; latest: number; reads: number; staleReads: number; last: Op | null };
export type Op =
  | { kind: 'write'; ok: boolean; nodes: number[] }
  | { kind: 'read'; ok: boolean; nodes: number[]; value: number; stale: boolean };

export const create = (n: number, seed = 2): State => ({ seed, versions: Array(n).fill(0), latest: 0, reads: 0, staleReads: 0, last: null });

export const overlapGuaranteed = (n: number, r: number, w: number) => r + w > n;
export const tolerance = (n: number, r: number, w: number) => ({ write: n - w, read: n - r });

function pick(pool: number[], k: number, random: (n: number) => number): number[] {
  const rest = pool.slice();
  return Array.from({ length: k }, () => rest.splice(random(rest.length), 1)[0]);
}

/**
 * The write succeeds as soon as W nodes acknowledge it. The model takes the moment before the
 * other nodes get it, which is the case a quorum must survive.
 */
export function write(s: State, nodes: Node[], w: number): State {
  const r = rng(s.seed);
  const writable = nodes.map((x, i) => (x === 'up' ? i : -1)).filter((i) => i >= 0);
  if (writable.length < w) return { ...s, last: { kind: 'write', ok: false, nodes: [] } };
  const chosen = pick(writable, w, r.int);
  const latest = s.latest + 1;
  return { ...s, seed: r.state(), latest, versions: s.versions.map((v, i) => (chosen.includes(i) ? latest : v)), last: { kind: 'write', ok: true, nodes: chosen } };
}

/** `worst`: ask the nodes with the oldest data first. */
export function read(s: State, nodes: Node[], rq: number, worst = false): State {
  const r = rng(s.seed);
  const reachable = nodes.map((x, i) => (x !== 'down' ? i : -1)).filter((i) => i >= 0);
  if (reachable.length < rq) return { ...s, last: { kind: 'read', ok: false, nodes: [], value: 0, stale: false } };
  const chosen = worst ? reachable.slice().sort((a, b) => s.versions[a] - s.versions[b]).slice(0, rq) : pick(reachable, rq, r.int);
  const value = Math.max(...chosen.map((i) => s.versions[i]));
  const stale = value < s.latest;
  return { ...s, seed: r.state(), reads: s.reads + 1, staleReads: s.staleReads + (stale ? 1 : 0), last: { kind: 'read', ok: true, nodes: chosen, value, stale } };
}
