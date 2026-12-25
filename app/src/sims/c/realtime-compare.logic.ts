import { rng } from '../b/rng.ts';

export type Method = 'short' | 'long' | 'sse' | 'ws';
export type Config = { seed: number; interval: number; drop: boolean; resume: boolean };
export const END = 30;
export const OUTAGE = { from: 12, to: 18 };
export const LAT = 0.1;
export const LONG_TIMEOUT = 10;

export type Delivery = { id: number; at: number; got: number | null };
export type Result = { requests: { at: number; empty: boolean; failed: boolean }[]; deliveries: Delivery[] };

/** Event times in seconds; one always falls inside the outage. */
export function events(seed: number): number[] {
  const r = rng(seed);
  const t = [2 + r.next() * 4, 7 + r.next() * 4, OUTAGE.from + 1 + r.next() * 3, 19 + r.next() * 3, 23 + r.next() * 3];
  return t.map((x) => Math.round(x * 10) / 10);
}

const down = (c: Config, t: number) => c.drop && t >= OUTAGE.from && t < OUTAGE.to;

export function simulate(method: Method, c: Config): Result {
  const ev = events(c.seed);
  const got: (number | null)[] = ev.map(() => null);
  const requests: Result['requests'] = [];
  const give = (i: number, at: number) => {
    if (got[i] === null && at <= END) got[i] = at;
  };
  /** Events the server holds at time t that the client does not have. The client sends the last id it has. */
  const waiting = (t: number) => ev.map((at, i) => ({ at, i })).filter((e) => e.at <= t && got[e.i] === null);

  if (method === 'short') {
    for (let t = c.interval; t <= END; t += c.interval) {
      if (down(c, t)) {
        requests.push({ at: t, empty: false, failed: true });
        continue;
      }
      const list = waiting(t + LAT);
      list.forEach((e) => give(e.i, t + 2 * LAT));
      requests.push({ at: t, empty: list.length === 0, failed: false });
    }
  } else if (method === 'long') {
    let t = 0;
    while (t < END) {
      if (down(c, t)) {
        t = OUTAGE.to + 1;
        continue;
      }
      const arrive = t + LAT;
      const have = waiting(arrive);
      const coming = ev.find((at, i) => got[i] === null && at > arrive);
      const answer = have.length ? arrive : Math.min(coming ?? Infinity, arrive + LONG_TIMEOUT);
      // The connection dies while the server is holding the request.
      if (c.drop && t < OUTAGE.from && answer + LAT > OUTAGE.from) {
        requests.push({ at: t, empty: false, failed: true });
        t = OUTAGE.to + 1;
        continue;
      }
      if (answer > END) {
        requests.push({ at: t, empty: false, failed: false });
        break;
      }
      const list = waiting(answer);
      list.forEach((e) => give(e.i, answer + LAT));
      requests.push({ at: t, empty: list.length === 0, failed: false });
      t = answer + LAT;
    }
  } else {
    requests.push({ at: 0, empty: false, failed: false });
    const back = OUTAGE.to + 1;
    ev.forEach((at, i) => {
      const lost = c.drop && at + LAT >= OUTAGE.from && at < back;
      if (!lost) give(i, at + LAT);
      else if (c.resume) give(i, back + 2 * LAT);
    });
    if (c.drop) requests.push({ at: back, empty: false, failed: false });
  }
  return { requests, deliveries: ev.map((at, id) => ({ id: id + 1, at, got: got[id] })) };
}

export function summary(r: Result, upTo = END) {
  const reqs = r.requests.filter((x) => x.at <= upTo);
  const done = r.deliveries.filter((d) => d.got !== null && d.got <= upTo);
  return {
    requests: reqs.length,
    wasted: reqs.filter((x) => x.empty).length,
    failed: reqs.filter((x) => x.failed).length,
    delivered: done.length,
    delay: done.length ? done.reduce((s, d) => s + d.got! - d.at, 0) / done.length : null,
    lost: upTo >= END ? r.deliveries.filter((d) => d.got === null && d.at + 1 < END).length : 0,
  };
}
