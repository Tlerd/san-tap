import { rng } from './rng.ts';

export type Policy = 'primary' | 'any' | 'ryw-wait' | 'ryw-primary' | 'sticky';
export type Sync = 'async' | 'sync';
/** A write: version number, time written, and the time each replica applies it. */
export type Write = { lsn: number; at: number; apply: [number, number]; ackAt: number };
export type Read = { from: 'primary' | 'replica 1' | 'replica 2'; value: number; waited: number; stale: boolean; backwards: boolean };
export type State = { now: number; seed: number; writes: Write[]; lastRead: number; read: Read | null; dead: null | { promoted: 1 | 2; kept: number; lost: number; unacked: number } };

export const create = (seed = 4): State => ({ now: 0, seed, writes: [], lastRead: 0, read: null, dead: null });

/** With sync commit the client is acknowledged only after replica 1 (the synchronous standby) applied the write. */
export function write(s: State, lags: [number, number], sync: Sync): State {
  if (s.dead) return s;
  const prev = s.writes[s.writes.length - 1];
  const apply: [number, number] = [0, 1].map((i) => Math.max(s.now + lags[i], prev?.apply[i] ?? 0)) as [number, number];
  const lsn = (prev?.lsn ?? 0) + 1;
  return { ...s, read: null, writes: [...s.writes, { lsn, at: s.now, apply, ackAt: sync === 'sync' ? apply[0] : s.now }] };
}

export const wait = (s: State, ms: number): State => ({ ...s, now: s.now + ms });
export const appliedLsn = (s: State, replica: 1 | 2) => s.writes.reduce((m, w) => (w.apply[replica - 1] <= s.now ? w.lsn : m), 0);
export const primaryLsn = (s: State) => s.writes.length;
/** The newest write this client was told "xong". */
export const ackedLsn = (s: State) => s.writes.reduce((m, w) => (w.ackAt <= s.now ? w.lsn : m), 0);

export function read(s0: State, policy: Policy, sticky: 1 | 2 = 2): State {
  if (s0.dead) return s0;
  const r = rng(s0.seed);
  let s = s0;
  const mine = ackedLsn(s);
  const pick = (1 + r.int(2)) as 1 | 2;
  let replica: 1 | 2 | null = null;
  let waited = 0;
  if (policy === 'any') replica = pick;
  else if (policy === 'sticky') replica = sticky;
  else if (policy === 'ryw-primary') replica = appliedLsn(s, pick) >= mine ? pick : null;
  else if (policy === 'ryw-wait') {
    replica = pick;
    if (mine > 0) {
      waited = Math.max(0, s.writes[mine - 1].apply[pick - 1] - s.now);
      s = wait(s, waited);
    }
  }
  const value = replica ? appliedLsn(s, replica) : primaryLsn(s);
  const result: Read = { from: replica ? `replica ${replica}` : 'primary', value, waited, stale: value < mine, backwards: value < s.lastRead };
  return { ...s, seed: r.state(), lastRead: value, read: result };
}

/** The primary dies now. Changes still on the network never arrive; the most advanced replica is promoted. */
export function killPrimary(s: State): State {
  const a = appliedLsn(s, 1);
  const b = appliedLsn(s, 2);
  const promoted = a >= b ? 1 : 2;
  const kept = Math.max(a, b);
  const acked = ackedLsn(s);
  return { ...s, read: null, dead: { promoted, kept, lost: Math.max(0, acked - kept), unacked: s.writes.length - Math.max(acked, kept) } };
}
