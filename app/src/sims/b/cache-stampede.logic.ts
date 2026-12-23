import { rng } from './rng.ts';

export type Mode = 'plain' | 'single-flight' | 'jitter' | 'swr';
export type Config = { mode: Mode; keys: number; totalQps: number; seed?: number };
export type Second = { db: number; hit: number; requests: number };

export const TTL_S = 10;
export const QUERY_S = 1;
export const JITTER = 0.3;
export const HORIZON_S = 40;
const DT = 100;

/** All keys are filled at t=0. Each key gets the same share of the traffic. */
export function simulate({ mode, keys, totalQps, seed = 3 }: Config): Second[] {
  const r = rng(seed);
  const ttl = () => TTL_S * 1000 * (mode === 'jitter' ? 1 + (r.next() * 2 - 1) * JITTER : 1);
  const state = Array.from({ length: keys }, () => ({ expires: ttl(), ready: null as number | null, owed: 0 }));
  const out: Second[] = Array.from({ length: HORIZON_S }, () => ({ db: 0, hit: 0, requests: 0 }));
  const perTick = (totalQps * DT) / 1000 / keys;

  for (let t = 0; t < HORIZON_S * 1000; t += DT) {
    const sec = out[Math.floor(t / 1000)];
    for (const k of state) {
      if (k.ready !== null && t >= k.ready) {
        k.expires = k.ready + ttl();
        k.ready = null;
      }
      k.owed += perTick;
      const n = Math.floor(k.owed + 1e-9);
      k.owed -= n;
      if (n === 0) continue;
      sec.requests += n;
      if (t < k.expires) {
        sec.hit += n;
        continue;
      }
      const first = k.ready === null;
      if (first) k.ready = t + QUERY_S * 1000;
      if (mode === 'single-flight') sec.db += first ? 1 : 0;
      else if (mode === 'swr') {
        sec.db += first ? 1 : 0;
        sec.hit += n;
      } else sec.db += n;
    }
  }
  return out;
}

export function summary(run: Second[]) {
  const sum = (f: (s: Second) => number) => run.reduce((a, s) => a + f(s), 0);
  const requests = sum((s) => s.requests);
  return { peak: Math.max(0, ...run.map((s) => s.db)), db: sum((s) => s.db), hitRatio: requests ? sum((s) => s.hit) / requests : 0 };
}

export const dbLoad = (qps: number, hitRatio: number) => qps * (1 - hitRatio);
