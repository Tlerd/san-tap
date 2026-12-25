export type Policy = 'lru' | 'lfu' | 'ttl';
export const KEYS = ['A', 'B', 'C', 'D', 'E', 'F'];
/** Lifetime of each key, in requests. */
export const TTL: Record<string, number> = { A: 6, B: 20, C: 12, D: 30, E: 8, F: 16 };

export type Entry = { key: string; last: number; count: number; expires: number };
export type Step = { cache: Entry[]; key: string; hit: boolean; expired: string[]; evicted: string | null; why: string };
export type Run = { steps: Step[]; hits: number };

export function simulate(policy: Policy, capacity: number, seq: string[]): Run {
  let cache: Entry[] = [];
  let hits = 0;
  const steps = seq.map((key, now) => {
    // Only the TTL policy gives keys a lifetime here.
    const expired = policy === 'ttl' ? cache.filter((e) => e.expires <= now).map((e) => e.key) : [];
    cache = cache.filter((e) => !expired.includes(e.key));
    const found = cache.find((e) => e.key === key);
    let evicted: string | null = null;
    let why = '';
    if (found) {
      hits++;
      cache = cache.map((e) => (e === found ? { ...e, last: now, count: e.count + 1 } : e));
    } else {
      if (cache.length >= capacity) {
        const victim = [...cache].sort((a, b) =>
          policy === 'lru' ? a.last - b.last : policy === 'lfu' ? a.count - b.count || a.last - b.last : a.expires - b.expires,
        )[0];
        evicted = victim.key;
        why =
          policy === 'lru'
            ? `lâu nhất chưa được dùng (${now - victim.last} lượt)`
            : policy === 'lfu'
              ? `được dùng ít lần nhất (${victim.count} lần)`
              : `sắp hết hạn nhất (còn ${victim.expires - now} lượt)`;
        cache = cache.filter((e) => e !== victim);
      }
      cache = [...cache, { key, last: now, count: 1, expires: now + TTL[key] }];
    }
    return { cache, key, hit: !!found, expired, evicted, why };
  });
  return { steps, hits };
}

export const SAMPLES = {
  scan: { label: 'Key nóng rồi quét một lượt', seq: 'ABABABCDEFAB'.split('') },
  old: { label: 'Key từng rất nóng', seq: 'AAAAAABCDBCDBCD'.split('') },
  loop: { label: 'Quét vòng tròn', seq: 'ABCDABCDABCD'.split('') },
} as const;
