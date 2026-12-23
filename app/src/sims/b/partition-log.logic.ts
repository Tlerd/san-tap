import { rng } from './rng.ts';

export type Config = { partitions: number; consumers: number; keyMode: 'booking' | 'random'; poisonMode: 'retry' | 'dlq' };
export type Msg = { key: string; seq: number; poison: boolean };
export type State = {
  t: number;
  seed: number;
  logs: Msg[][];
  offsets: number[];
  attempts: number[];
  nextSeq: Record<string, number>;
  cursor: number[]; // round-robin position of each consumer
  seen: Record<string, number>; // highest seq processed per key
  outOfOrder: number;
  processed: number;
  dlq: Msg[];
  last: string;
};

export const BOOKINGS = ['B1', 'B2', 'B3', 'B4', 'B5', 'B6'];
export const MAX_ATTEMPTS = 3;

export const hash = (key: string) => [...key].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0, 7);

export const create = (partitions: number, seed = 9): State => ({
  t: 0, seed, logs: Array.from({ length: partitions }, () => []), offsets: Array(partitions).fill(0), attempts: Array(partitions).fill(0),
  nextSeq: {}, cursor: [], seen: {}, outOfOrder: 0, processed: 0, dlq: [], last: '',
});

export function produce(s0: State, cfg: Config, poison = false): State {
  const r = rng(s0.seed);
  const key = BOOKINGS[r.int(BOOKINGS.length)];
  const p = cfg.keyMode === 'booking' ? hash(key) % s0.logs.length : r.int(s0.logs.length);
  const seq = (s0.nextSeq[key] ?? 0) + 1;
  const logs = s0.logs.map((l, i) => (i === p ? [...l, { key, seq, poison }] : l));
  return { ...s0, logs, nextSeq: { ...s0.nextSeq, [key]: seq }, seed: r.state() };
}

/** Partition p belongs to consumer p % C, so a partition has exactly one consumer in the group. */
export const owned = (partitions: number, consumers: number, c: number) => Array.from({ length: partitions }, (_, p) => p).filter((p) => p % consumers === c);
export const lag = (s: State, p: number) => s.logs[p].length - s.offsets[p];

/** Each consumer handles at most one message. */
export function consume(s0: State, cfg: Config): State {
  const s: State = { ...s0, t: s0.t + 1, offsets: s0.offsets.slice(), attempts: s0.attempts.slice(), cursor: s0.cursor.slice(), seen: { ...s0.seen }, dlq: s0.dlq.slice(), last: '' };
  for (let c = 0; c < cfg.consumers; c++) {
    const mine = owned(s.logs.length, cfg.consumers, c);
    const from = s.cursor[c] ?? 0;
    for (let i = 0; i < mine.length; i++) {
      const p = mine[(from + i) % mine.length];
      if (lag(s, p) === 0) continue;
      const m = s.logs[p][s.offsets[p]];
      if (m.poison) {
        s.attempts[p]++;
        if (cfg.poisonMode === 'dlq' && s.attempts[p] >= MAX_ATTEMPTS) {
          s.dlq.push(m);
          s.offsets[p]++;
          s.attempts[p] = 0;
          s.last = 'dlq';
        } else s.last = 'poison-retry';
        // Retry in place blocks this partition, and the consumer keeps coming back to it.
        s.cursor[c] = (from + i) % mine.length;
      } else {
        s.offsets[p]++;
        s.processed++;
        if (m.seq < (s.seen[m.key] ?? 0)) {
          s.outOfOrder++;
          s.last = 'reorder';
        }
        s.seen[m.key] = Math.max(s.seen[m.key] ?? 0, m.seq);
        s.cursor[c] = (from + i + 1) % mine.length;
      }
      break;
    }
  }
  return s;
}

/** One tick: 2 new events, then the group consumes. */
export const tick = (s: State, cfg: Config) => consume(produce(produce(s, cfg), cfg), cfg);
