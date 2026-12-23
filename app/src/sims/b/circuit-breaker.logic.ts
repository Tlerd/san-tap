import { rng } from './rng.ts';

export type Input = {
  errorRate: number; // 0..1
  latencyMs: number;
  threshold: number; // failure share that opens the breaker
  openMs: number;
  breaker: boolean;
  bulkhead: boolean;
};
export type Phase = 'closed' | 'open' | 'half-open';
type Call = { kind: 'pay' | 'list'; done: number; fail: boolean; probe: boolean; gen: number };
export type State = {
  t: number;
  seed: number;
  phase: Phase;
  gen: number;
  openUntil: number;
  probesSent: number;
  probesOk: number;
  window: boolean[]; // true = failure
  calls: Call[];
  pay: { ok: number; failed: number; fast: number; noThread: number };
  list: { ok: number; noThread: number };
  recentList: boolean[];
  lastEvent: string;
};

export const DT = 100;
export const POOL = 20;
export const BULKHEAD = 10;
export const TIMEOUT_MS = 3000;
export const WINDOW = 20;
export const MIN_CALLS = 10;
export const PROBES = 3;

export const create = (seed = 5): State => ({
  t: 0, seed, phase: 'closed', gen: 0, openUntil: 0, probesSent: 0, probesOk: 0, window: [], calls: [],
  pay: { ok: 0, failed: 0, fast: 0, noThread: 0 }, list: { ok: 0, noThread: 0 }, recentList: [], lastEvent: 'start',
});

/** One tick of 100 ms: 2 payment requests and 1 "xem lịch sân" request arrive. */
export function step(s0: State, inp: Input): State {
  const s: State = { ...s0, window: s0.window.slice(), pay: { ...s0.pay }, list: { ...s0.list }, recentList: s0.recentList.slice(), t: s0.t + DT, lastEvent: '' };
  const r = rng(s.seed);
  const open = () => {
    s.phase = 'open';
    s.gen++;
    s.openUntil = s.t + inp.openMs;
    s.window = [];
    s.lastEvent = 'opened';
  };
  const close = () => {
    s.phase = 'closed';
    s.gen++;
    s.window = [];
    s.lastEvent = 'closed';
  };
  if (!inp.breaker && s.phase !== 'closed') close();

  const done = s.calls.filter((c) => c.done <= s.t);
  s.calls = s.calls.filter((c) => c.done > s.t);
  for (const c of done) {
    if (c.kind === 'list') {
      s.list.ok++;
      continue;
    }
    if (c.fail) s.pay.failed++;
    else s.pay.ok++;
    if (!inp.breaker || c.gen !== s.gen) continue;
    if (c.probe) {
      if (c.fail) open();
      else if (++s.probesOk >= PROBES) close();
    } else if (s.phase === 'closed') {
      s.window.push(c.fail);
      if (s.window.length > WINDOW) s.window.shift();
      const rate = s.window.filter(Boolean).length / s.window.length;
      if (s.window.length >= MIN_CALLS && rate >= inp.threshold) open();
    }
  }
  if (s.phase === 'open' && s.t >= s.openUntil) {
    s.phase = 'half-open';
    s.gen++;
    s.probesSent = 0;
    s.probesOk = 0;
    s.lastEvent = 'half-open';
  }

  const arrivals: Call['kind'][] = ['pay', 'pay', 'list'];
  for (let i = arrivals.length - 1; i > 0; i--) {
    const j = r.int(i + 1);
    [arrivals[i], arrivals[j]] = [arrivals[j], arrivals[i]];
  }
  for (const kind of arrivals) {
    const held = s.calls.filter((c) => c.kind === kind).length;
    const full = inp.bulkhead ? held >= (kind === 'pay' ? BULKHEAD : POOL - BULKHEAD) : s.calls.length >= POOL;
    if (kind === 'list') {
      s.recentList.push(!full);
      if (s.recentList.length > 20) s.recentList.shift();
      if (full) s.list.noThread++;
      else s.calls.push({ kind, done: s.t + DT, fail: false, probe: false, gen: s.gen });
      continue;
    }
    const probe = s.phase === 'half-open';
    if (s.phase === 'open' || (probe && s.probesSent >= PROBES)) {
      s.pay.fast++;
    } else if (full) {
      s.pay.noThread++;
    } else {
      const timedOut = inp.latencyMs > TIMEOUT_MS;
      const fail = timedOut || r.next() < inp.errorRate;
      if (probe) s.probesSent++;
      s.calls.push({ kind, done: s.t + Math.min(inp.latencyMs, TIMEOUT_MS), fail, probe, gen: s.gen });
    }
  }
  s.seed = r.state();
  return s;
}

export const held = (s: State, kind?: 'pay' | 'list') => s.calls.filter((c) => !kind || c.kind === kind).length;
/** Share of the last 20 "xem lịch sân" requests that got a thread. */
export const listHealth = (s: State) => (s.recentList.length ? s.recentList.filter(Boolean).length / s.recentList.length : 1);
