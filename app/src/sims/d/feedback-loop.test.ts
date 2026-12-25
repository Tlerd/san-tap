import assert from 'node:assert/strict';
import { test } from 'node:test';
import { autoscale, retries, type RetryConfig } from './feedback-loop.logic.ts';

const c: RetryConfig = { attempts: 3, budget: false, delay: 1, shed: false };
const tail = (x: RetryConfig) => retries(x).served.at(-1)!;
test('without retries the spike dies out', () => assert.equal(tail({ ...c, attempts: 0 }), 80));
test('with 3 retries the system stays collapsed after the spike (metastable)', () => {
  const r = retries(c);
  assert.ok(r.served.at(-1)! < 50);
  assert.ok(r.offered.at(-1)! > 230);
  assert.equal(r.served[5], 80);
});
test('fewer retries, a budget, or shedding let it recover', () => {
  assert.ok(tail({ ...c, attempts: 1 }) >= 79);
  assert.ok(tail({ ...c, budget: true }) >= 79);
  assert.ok(tail({ ...c, shed: true }) >= 79);
});
test('a short delay with a strong reaction settles, a long delay oscillates', () => {
  const spread = (v: number[]) => Math.max(...v.slice(-20)) - Math.min(...v.slice(-20));
  assert.ok(spread(autoscale({ delay: 1, countPending: false }).ready) < 1);
  assert.ok(spread(autoscale({ delay: 6, countPending: false }).ready) > 4);
  assert.ok(spread(autoscale({ delay: 6, countPending: true }).ready) < 1);
});
