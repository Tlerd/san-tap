export const TICKS = 80;
export const CAPACITY = 100;
export const LOAD = 80;
export const SPIKE = { from: 10, to: 16, load: 200 };
export type RetryConfig = { attempts: number; budget: boolean; delay: number; shed: boolean };

/**
 * Flows per second. Without shedding an overloaded server wastes work on requests whose caller has given up,
 * so useful throughput is capacity² / offered. With shedding the extra requests are refused cheaply.
 */
export function retries(c: RetryConfig) {
  // due[t][n]: requests that make retry number n at second t
  const due = Array.from({ length: TICKS + c.delay }, () => new Array<number>(c.attempts + 1).fill(0));
  const offered: number[] = [];
  const served: number[] = [];
  for (let t = 0; t < TICKS; t++) {
    const fresh = t >= SPIKE.from && t < SPIKE.to ? SPIKE.load : LOAD;
    const groups = [fresh, ...due[t].slice(1)];
    const total = groups.reduce((a, b) => a + b, 0);
    const good = total <= CAPACITY ? total : c.shed ? CAPACITY : (CAPACITY * CAPACITY) / total;
    const failRate = (total - good) / total;
    let next = groups.slice(0, c.attempts).map((n) => n * failRate);
    if (c.budget) {
      const want = next.reduce((a, b) => a + b, 0);
      const k = want > fresh * 0.1 ? (fresh * 0.1) / want : 1;
      next = next.map((n) => n * k);
    }
    next.forEach((n, i) => (due[t + c.delay][i + 1] += n));
    offered.push(Math.round(total));
    served.push(Math.round(good));
  }
  return { offered, served };
}

export const PER_MACHINE = 50;
export const NEED = 12;
/**
 * Demand jumps from 4 to 12 machines' worth at second 10. Each second the scaler orders 35% of the gap it sees;
 * an order (up or down) takes effect `delay` seconds later.
 */
export function autoscale({ delay, countPending }: { delay: number; countPending: boolean }) {
  const ready: number[] = [];
  const need: number[] = [];
  const orders: number[] = [];
  let have = 4;
  for (let t = 0; t < TICKS; t++) {
    have = Math.max(1, Math.min(30, have + (orders[t - delay] ?? 0)));
    const want = t >= 10 ? NEED : 4;
    const pending = countPending ? orders.slice(Math.max(0, t - delay + 1), t).reduce((a, b) => a + b, 0) : 0;
    orders.push(0.35 * (want - have - pending));
    ready.push(have);
    need.push(want);
  }
  return { ready, need };
}
