/** Time is in whole milliseconds. */
export type Config = { rate: number; burst: number };
export type Verdict = { ok: boolean; retryAfter: number };
export type State = {
  now: number;
  tokens: number;
  windowStart: number;
  windowCount: number;
  log: { at: number; bucket: boolean; window: boolean }[];
  last: { sent: number; bucketOk: number; windowOk: number; bucketRetry: number; windowRetry: number } | null;
};

/** The fixed window allows the same average: `burst` requests per burst/rate seconds. */
export const windowMs = (c: Config) => Math.round((c.burst / c.rate) * 1000);
export const create = (c: Config): State => ({ now: 0, tokens: c.burst, windowStart: 0, windowCount: 0, log: [], last: null });

export function advance(s: State, c: Config, ms: number): State {
  const now = s.now + ms;
  const size = windowMs(c);
  const windowStart = Math.floor(now / size) * size;
  return {
    ...s,
    now,
    tokens: Math.min(c.burst, s.tokens + (ms * c.rate) / 1000),
    windowStart,
    windowCount: windowStart === s.windowStart ? s.windowCount : 0,
  };
}

/** Sends n requests at the same instant to both limiters. Retry-After is in whole seconds, rounded up. */
export function send(s: State, c: Config, n: number): State {
  let { tokens, windowCount } = s;
  const log = s.log.slice(-199);
  const last = { sent: n, bucketOk: 0, windowOk: 0, bucketRetry: 0, windowRetry: 0 };
  for (let i = 0; i < n; i++) {
    const bucket = tokens >= 1 - 1e-9;
    if (bucket) {
      tokens = Math.max(0, tokens - 1);
      last.bucketOk++;
    } else last.bucketRetry = Math.max(1, Math.ceil((1 - tokens) / c.rate - 1e-9));
    const window = windowCount < c.burst;
    if (window) {
      windowCount++;
      last.windowOk++;
    } else last.windowRetry = Math.max(1, Math.ceil((s.windowStart + windowMs(c) - s.now) / 1000));
    log.push({ at: s.now, bucket, window });
  }
  return { ...s, tokens, windowCount, log, last };
}

/** A burst just before a window edge and one just after it. */
export function edgeBurst(s: State, c: Config): State {
  const size = windowMs(c);
  const edge = (Math.floor(s.now / size) + 2) * size;
  const before = send(advance(s, c, edge - 100 - s.now), c, c.burst);
  const after = send(advance(before, c, 200), c, c.burst);
  return { ...after, last: { ...after.last!, sent: c.burst * 2, bucketOk: before.last!.bucketOk + after.last!.bucketOk, windowOk: before.last!.windowOk + after.last!.windowOk } };
}
