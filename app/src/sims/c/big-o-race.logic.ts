import { rng } from '../b/rng.ts';

export type Algo = 'map' | 'binary' | 'scan' | 'sort' | 'nested';
export const SIZES = [10, 100, 500, 1000, 2000, 10_000, 100_000, 1_000_000];
/** Up to this n the steps are counted from a real run; above it they come from a formula. */
export const REAL_MAX = 2000;

const sorted = (n: number) => Array.from({ length: n }, (_, i) => i * 2);

/** Looks for a value that is not there: the worst case. */
export function scanSteps(a: number[], target: number): number {
  let steps = 0;
  for (const x of a) {
    steps++;
    if (x === target) break;
  }
  return steps;
}

export function binarySteps(a: number[], target: number): number {
  let lo = 0;
  let hi = a.length - 1;
  let steps = 0;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    steps++;
    if (a[mid] === target) break;
    if (a[mid] < target) lo = mid + 1;
    else hi = mid - 1;
  }
  return steps;
}

/** A small chained hash table; counts one hash plus each key compared, averaged over 100 lookups. */
export function mapSteps(a: number[]): number {
  const buckets: number[][] = Array.from({ length: a.length * 2 }, () => []);
  const slot = (k: number) => (Math.imul(k, 0x9e3779b1) >>> 7) % buckets.length;
  for (const k of a) buckets[slot(k)].push(k);
  const r = rng(7);
  let steps = 0;
  for (let i = 0; i < 100; i++) {
    const want = a[r.int(a.length)];
    steps++;
    for (const k of buckets[slot(want)]) {
      steps++;
      if (k === want) break;
    }
  }
  return Math.round(steps / 10) / 10;
}

/** Comparisons made by merge sort on a shuffled list. */
export function sortSteps(n: number): number {
  const r = rng(n);
  let steps = 0;
  const merge = (a: number[]): number[] => {
    if (a.length < 2) return a;
    const half = a.length >> 1;
    const x = merge(a.slice(0, half));
    const y = merge(a.slice(half));
    const out: number[] = [];
    let i = 0;
    let j = 0;
    while (i < x.length && j < y.length) {
      steps++;
      out.push(x[i] <= y[j] ? x[i++] : y[j++]);
    }
    return out.concat(x.slice(i), y.slice(j));
  };
  merge(Array.from({ length: n }, () => r.int(n * 10)));
  return steps;
}

/** Looks for two equal values by comparing every pair; there are none. */
export function nestedSteps(n: number): number {
  const a = sorted(n);
  let steps = 0;
  for (let i = 0; i < a.length; i++)
    for (let j = i + 1; j < a.length; j++) {
      steps++;
      if (a[i] === a[j]) return steps;
    }
  return steps;
}

export function formula(algo: Algo, n: number): number {
  if (algo === 'map') return 2;
  if (algo === 'binary') return Math.floor(Math.log2(n)) + 1;
  if (algo === 'scan') return n;
  if (algo === 'sort') return Math.round(n * Math.log2(n));
  return (n * (n - 1)) / 2;
}

export function steps(algo: Algo, n: number): { steps: number; measured: boolean } {
  if (n > REAL_MAX) return { steps: formula(algo, n), measured: false };
  const value =
    algo === 'map' ? mapSteps(sorted(n)) : algo === 'binary' ? binarySteps(sorted(n), -1) : algo === 'scan' ? scanSteps(sorted(n), -1) : algo === 'sort' ? sortSteps(n) : nestedSteps(n);
  return { steps: value, measured: true };
}

/** Rough wall time at 100 million simple steps per second. */
export function duration(stepCount: number): string {
  const s = stepCount / 1e8;
  if (s < 1e-6) return 'dưới 1 µs';
  if (s < 1e-3) return `${Math.round(s * 1e6)} µs`;
  if (s < 1) return `${Math.round(s * 1e3)} ms`;
  if (s < 120) return `${s.toFixed(1)} giây`;
  if (s < 7200) return `${Math.round(s / 60)} phút`;
  return `${(s / 3600).toFixed(1)} giờ`;
}
