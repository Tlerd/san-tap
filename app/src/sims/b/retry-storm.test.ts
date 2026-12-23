import assert from 'node:assert/strict';
import { test } from 'node:test';
import { backoff, recoverySeconds, served, simulate, type Config } from './retry-storm.logic.ts';

const base: Config = { policy: 'jitter', maxAttempts: 5, budget: false, capacity: 80 };
const peak = (c: Config) => Math.max(...simulate(c).map((s) => s.total));

test('same seed gives the same run', () => assert.deepEqual(simulate(base), simulate(base)));
test('overload lowers goodput', () => {
  assert.equal(served(5, 8), 5);
  assert.ok(served(80, 8) < 8);
});
test('backoff grows and is capped; jitter stays below it', () => {
  assert.equal(backoff('exp', 1, () => 0), 500);
  assert.equal(backoff('exp', 3, () => 0), 2000);
  assert.equal(backoff('exp', 20, () => 0), 8000);
  assert.ok(backoff('jitter', 3, () => 0.5) < 2000);
});
test('without retry the system recovers at once', () => assert.ok(recoverySeconds(simulate({ ...base, policy: 'none' }), 80)! <= 1));
test('immediate retry makes a storm far above capacity', () => {
  const run = simulate({ ...base, policy: 'immediate', maxAttempts: 10 });
  assert.ok(Math.max(...run.map((s) => s.total)) > 3 * 80);
});
test('unlimited immediate retry never recovers', () => assert.equal(recoverySeconds(simulate({ ...base, policy: 'immediate', maxAttempts: 1000 }), 80), null));
test('jitter has a lower peak than immediate and recovers', () => {
  assert.ok(peak(base) < peak({ ...base, policy: 'immediate' }));
  assert.notEqual(recoverySeconds(simulate(base), 80), null);
});
test('retry budget keeps retries near 10% of first attempts', () => {
  const run = simulate({ ...base, policy: 'immediate', maxAttempts: 1000, budget: true });
  const first = run.reduce((a, s) => a + s.first, 0);
  const total = run.reduce((a, s) => a + s.total, 0);
  assert.ok(total - first <= 0.1 * first + 10);
  assert.notEqual(recoverySeconds(run, 80), null);
});
