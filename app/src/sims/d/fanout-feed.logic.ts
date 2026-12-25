export type Strategy = 'write' | 'read' | 'hybrid';
export const FOLLOWS = 200;
export const BIG_FOLLOWED = 3;
export const WRITE_RATE = 50_000;

/** Daily cost caused by one account. `readsPerOpen` is what one reader pays to open the feed. */
export function cost(strategy: Strategy, x: { followers: number; posts: number; opens: number; threshold: number }) {
  const push = strategy === 'write' || (strategy === 'hybrid' && x.followers < x.threshold);
  return {
    push,
    writes: push ? x.posts * x.followers : x.posts,
    extraReads: push ? 0 : x.followers * x.opens,
    readsPerOpen: strategy === 'write' ? 1 : strategy === 'read' ? FOLLOWS : 1 + BIG_FOLLOWED,
    delaySeconds: push ? x.followers / WRITE_RATE : 0,
  };
}
