import { rng } from './rng.ts';

export type Params = { lambda: number; workers: number; serviceMs: number; limit: number | null; timeoutMs: number };
type Job = { at: number };
export type State = {
  t: number; // ms
  seed: number;
  nextArrival: number;
  queue: Job[];
  busy: (Job & { done: number })[];
  arrivals: number;
  rejected: number;
  completed: number;
  good: number;
  latencies: number[]; // after warmup
  area: number; // integral of "requests in system" over time, after warmup
  busyArea: number;
  history: { queue: number }[];
};

export const WARMUP_MS = 5000;

export function createSim(p: Params, seed = 11): State {
  const r = rng(seed);
  const first = r.exp(1000 / p.lambda);
  return { t: 0, seed: r.state(), nextArrival: first, queue: [], busy: [], arrivals: 0, rejected: 0, completed: 0, good: 0, latencies: [], area: 0, busyArea: 0, history: [] };
}

/** Discrete-event simulation: Poisson arrivals, exponential service time, FIFO queue. */
export function step(s0: State, p: Params, durationMs = 1000): State {
  const s: State = { ...s0, queue: s0.queue.slice(), busy: s0.busy.slice(), latencies: s0.latencies.slice(), history: s0.history.slice() };
  const r = rng(s.seed);
  const end = s.t + durationMs;
  const advance = (to: number) => {
    const span = to - Math.max(s.t, WARMUP_MS);
    if (span > 0) {
      s.area += span * (s.busy.length + s.queue.length);
      s.busyArea += span * s.busy.length;
    }
    s.t = to;
  };
  let head = 0;
  const start = (job: Job) => s.busy.push({ at: job.at, done: s.t + r.exp(p.serviceMs) });
  const inSystem = () => s.busy.length + s.queue.length - head;

  for (;;) {
    let k = -1;
    for (let i = 0; i < s.busy.length; i++) if (k < 0 || s.busy[i].done < s.busy[k].done) k = i;
    const nextDone = k < 0 ? Infinity : s.busy[k].done;
    const next = Math.min(nextDone, s.nextArrival);
    if (next > end) break;
    // queue.slice keeps `area` exact: entries before `head` have already left the queue.
    if (head > 0) {
      s.queue = s.queue.slice(head);
      head = 0;
    }
    advance(next);
    if (nextDone <= s.nextArrival) {
      const [job] = s.busy.splice(k, 1);
      const latency = s.t - job.at;
      if (s.t > WARMUP_MS) {
        s.completed++;
        s.latencies.push(latency);
        if (latency <= p.timeoutMs) s.good++;
      }
      if (s.queue.length > 0 && s.busy.length < p.workers) start(s.queue[head++]);
    } else {
      const counted = s.t > WARMUP_MS;
      if (counted) s.arrivals++;
      if (p.limit !== null && inSystem() >= p.limit) {
        if (counted) s.rejected++;
      } else if (s.busy.length < p.workers) start({ at: s.t });
      else s.queue.push({ at: s.t });
      s.nextArrival = s.t + r.exp(1000 / p.lambda);
    }
    // A change of p.workers upward takes queued jobs at the next event.
    while (s.busy.length < p.workers && s.queue.length > head) start(s.queue[head++]);
  }
  if (head > 0) s.queue = s.queue.slice(head);
  advance(end);
  s.seed = r.state();
  s.history.push({ queue: s.queue.length });
  return s;
}

export function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = values.slice().sort((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)];
}

export function stats(s: State, p: Params) {
  const sec = Math.max(0, s.t - WARMUP_MS) / 1000;
  const W = s.latencies.length ? s.latencies.reduce((a, b) => a + b, 0) / s.latencies.length / 1000 : 0;
  return {
    seconds: sec,
    utilization: sec ? s.busyArea / (sec * 1000 * p.workers) : 0,
    L: sec ? s.area / (sec * 1000) : 0,
    lambda: sec ? s.completed / sec : 0,
    W,
    throughput: sec ? s.completed / sec : 0,
    goodput: sec ? s.good / sec : 0,
    rejectRate: s.arrivals ? s.rejected / s.arrivals : 0,
    p50: percentile(s.latencies, 50),
    p99: percentile(s.latencies, 99),
  };
}

/** Mean time in system of an M/M/c queue (Erlang C), in ms. Infinity when the load is 100% or more. */
export function mmcMeanMs(rho: number, c: number, serviceMs: number): number {
  if (rho >= 1) return Infinity;
  const a = rho * c;
  let term = 1;
  let sum = 0;
  for (let k = 0; k < c; k++) {
    sum += term;
    term *= a / (k + 1);
  }
  const pWait = term / (1 - rho) / (sum + term / (1 - rho));
  return serviceMs + (pWait * serviceMs) / (c * (1 - rho));
}
