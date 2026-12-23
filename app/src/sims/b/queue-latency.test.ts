import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSim, mmcMeanMs, percentile, stats, step, type Params } from './queue-latency.logic.ts';

const base: Params = { lambda: 70, workers: 10, serviceMs: 100, limit: null, timeoutMs: 2000 };
const run = (p: Params, seconds: number) => {
  let s = createSim(p);
  for (let i = 0; i < seconds; i++) s = step(s, p);
  return stats(s, p);
};

test("Little's Law holds in steady state", () => {
  const r = run(base, 400);
  assert.ok(Math.abs(r.L - r.lambda * r.W) / r.L < 0.03, JSON.stringify(r));
});
test('utilization and mean latency match M/M/c', () => {
  const r = run(base, 600);
  assert.ok(Math.abs(r.utilization - 0.7) < 0.03);
  assert.ok(Math.abs(r.W * 1000 - mmcMeanMs(0.7, 10, 100)) < 8);
});
test('M/M/1 closed form', () => assert.ok(Math.abs(mmcMeanMs(0.5, 1, 100) - 200) < 1e-9));
test('curve explodes near 100%', () => {
  assert.ok(mmcMeanMs(0.99, 10, 100) > 5 * mmcMeanMs(0.7, 10, 100));
  assert.equal(mmcMeanMs(1, 10, 100), Infinity);
});
test('one long step equals many short ones', () => {
  const a = step(createSim(base), base, 3000);
  let b = createSim(base);
  for (let i = 0; i < 3; i++) b = step(b, base);
  assert.equal(a.completed, b.completed);
  assert.equal(a.t, b.t);
});
test('overload without limit: throughput stays, goodput collapses', () => {
  const r = run({ ...base, lambda: 150 }, 60);
  assert.ok(r.throughput > 90);
  assert.ok(r.goodput < 20);
});
test('overload with a limit: rejects, goodput stays high', () => {
  const r = run({ ...base, lambda: 150, limit: 15 }, 60);
  assert.ok(r.goodput > 80);
  assert.ok(r.rejectRate > 0.2);
});
test('percentile', () => {
  assert.equal(percentile([], 99), 0);
  assert.equal(percentile([4, 1, 3, 2], 50), 2);
  assert.equal(percentile([4, 1, 3, 2], 99), 4);
});
