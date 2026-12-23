export type Config = { ttl: number; pause: number; fencing: boolean };
export type Ev = { t: number; who: 'Worker 1' | 'Worker 2' | 'Lock' | 'Storage'; text: string; bad?: boolean; data: string; maxToken: number };
export type Outcome = 'ok' | 'zombie-accepted' | 'zombie-refused' | 'overlap';
export type Result = { events: Ev[]; outcome: Outcome; w1Write: number; w2Write: number | null };

export const WORK = 4;
export const PAUSE_AT = 2;
export const TOKEN_1 = 33;
export const TOKEN_2 = 34;

/**
 * Worker 1 takes the lease at t=0, needs WORK seconds and stops for `pause` seconds at PAUSE_AT.
 * Worker 2 takes the lease when it expires (only if worker 1 has not written by then).
 */
export function run({ ttl, pause, fencing }: Config): Result {
  const w1Write = WORK + pause;
  const expired = w1Write > ttl;
  const w2Write = expired ? ttl + WORK : null;
  let data = 'trống';
  let maxToken = 0;
  const events: Ev[] = [];
  const log = (t: number, who: Ev['who'], text: string, bad = false) => events.push({ t, who, text, bad, data, maxToken });

  const write = (t: number, who: 'Worker 1' | 'Worker 2', token: number) => {
    if (fencing && token < maxToken) return log(t, 'Storage', `Từ chối ${who}: token ${token} nhỏ hơn token ${maxToken} đã thấy.`);
    const stale = who === 'Worker 1' && expired;
    maxToken = Math.max(maxToken, token);
    data = `do ${who} ghi`;
    log(t, 'Storage', `Nhận bản ghi của ${who} (token ${token}).${stale ? ' Lease của nó đã hết hạn.' : ''}`, stale);
  };

  const timeline: { t: number; fn: () => void }[] = [
    { t: 0, fn: () => log(0, 'Lock', `Worker 1 nhận lease ${ttl}s, token ${TOKEN_1}.`) },
  ];
  if (pause > 0) timeline.push({ t: PAUSE_AT, fn: () => log(PAUSE_AT, 'Worker 1', `Dừng ${pause}s vì GC. Nó không biết thời gian đang trôi.`, true) });
  if (expired) {
    timeline.push({ t: ttl, fn: () => log(ttl, 'Lock', `Lease hết hạn. Worker 2 nhận lease mới, token ${TOKEN_2}.`) });
    timeline.push({ t: ttl + WORK, fn: () => write(ttl + WORK, 'Worker 2', TOKEN_2) });
  }
  timeline.push({ t: w1Write, fn: () => write(w1Write, 'Worker 1', TOKEN_1) });
  // Same instant: worker 2 writes first (stable sort keeps insertion order).
  timeline.sort((a, b) => a.t - b.t).forEach((e) => e.fn());

  let outcome: Outcome = 'ok';
  if (expired) {
    if (w1Write < w2Write!) outcome = 'overlap';
    else outcome = fencing ? 'zombie-refused' : 'zombie-accepted';
  }
  return { events, outcome, w1Write, w2Write };
}
