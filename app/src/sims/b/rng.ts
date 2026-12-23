/** mulberry32: small seeded generator, so that a run can be repeated. */
export function rng(seed: number) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    /** integer in [0, n) */
    int: (n: number) => Math.floor(next() * n),
    /** exponential distribution with the given mean */
    exp: (mean: number) => -Math.log(1 - next()) * mean,
    state: () => s,
  };
}
export type Rng = ReturnType<typeof rng>;
