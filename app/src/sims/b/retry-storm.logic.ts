import { rng } from './rng.ts';

export type Policy = 'none' | 'immediate' | 'fixed' | 'exp' | 'jitter';
export type Config = { policy: Policy; maxAttempts: number; budget: boolean; capacity: number; seed?: number };
export type Second = { total: number; first: number; ok: number; failed: number };

export const CLIENTS = 100;
export const HORIZON_S = 60;
export const OUTAGE = { from: 10, to: 15 };
export const BUDGET_RATIO = 0.1;
const DT = 100;

/** Delay before retry number `n` (n starts at 1), in ms. */
export function backoff(policy: Policy, n: number, random: () => number): number {
  if (policy === 'immediate') return DT;
  if (policy === 'fixed') return 1000;
  const e = Math.min(8000, 500 * 2 ** (n - 1));
  return policy === 'jitter' ? Math.max(DT, random() * e) : e;
}

/** An overloaded server wastes work on requests it drops, so goodput falls as load grows. */
export function served(load: number, cap: number): number {
  return load <= cap ? load : Math.round((cap * cap) / load);
}

export function simulate(cfg: Config): Second[] {
  const r = rng(cfg.seed ?? 7);
  const think = () => 1000 + r.next() * 2000;
  const clients = Array.from({ length: CLIENTS }, () => ({ at: r.next() * 2000, attempt: 1 }));
  const out: Second[] = Array.from({ length: HORIZON_S }, () => ({ total: 0, first: 0, ok: 0, failed: 0 }));
  const cap = (cfg.capacity * DT) / 1000;
  let tokens = 10;
  let credit = cap; // unused capacity absorbs a short random burst

  for (let t = 0; t < HORIZON_S * 1000; t += DT) {
    const sec = out[Math.floor(t / 1000)];
    const due = clients.filter((c) => c.at < t + DT);
    for (let i = due.length - 1; i > 0; i--) {
      const j = r.int(i + 1);
      [due[i], due[j]] = [due[j], due[i]];
    }
    const down = t >= OUTAGE.from * 1000 && t < OUTAGE.to * 1000;
    credit = Math.min(2 * cap, credit + cap);
    const good = down ? 0 : due.length <= credit ? due.length : served(due.length, cap);
    credit = Math.max(0, credit - good);
    due.forEach((c, i) => {
      sec.total++;
      if (c.attempt === 1) {
        sec.first++;
        tokens = Math.min(10, tokens + BUDGET_RATIO);
      }
      if (i < good) {
        sec.ok++;
        c.attempt = 1;
        c.at = t + think();
        return;
      }
      sec.failed++;
      let retry = cfg.policy !== 'none' && c.attempt < cfg.maxAttempts;
      if (retry && cfg.budget) {
        if (tokens >= 1) tokens -= 1;
        else retry = false;
      }
      if (retry) {
        c.at = t + backoff(cfg.policy, c.attempt, r.next);
        c.attempt++;
      } else {
        c.attempt = 1;
        c.at = t + think();
      }
    });
  }
  return out;
}

/** Seconds after the outage ends until 3 healthy seconds in a row; null if never. */
export function recoverySeconds(run: Second[], capacity: number): number | null {
  const healthy = (s: Second) => s.total <= capacity && s.total > 0 && s.ok / s.total >= 0.95;
  for (let i = OUTAGE.to; i + 2 < run.length; i++) {
    if (healthy(run[i]) && healthy(run[i + 1]) && healthy(run[i + 2])) return i - OUTAGE.to;
  }
  return null;
}
