import assert from 'node:assert/strict';
import { test } from 'node:test';
import { POOL, build, estimate, falsePositive, maybe, measured, positions } from './bloom-filter.logic.ts';

test('không bao giờ sót: key đã thêm luôn trả lời có thể có', () => {
  const f = build(32, 3, POOL);
  for (const k of POOL) assert.ok(maybe(f, k));
  assert.equal(positions('an', 32, 3).length, 3);
});
test('filter rỗng không báo nhầm, filter chật thì có', () => {
  assert.equal(measured(build(64, 3, [])), 0);
  assert.equal(falsePositive(build(64, 3, [])), null);
  const full = build(16, 3, POOL.slice(0, 8));
  const fp = falsePositive(full)!;
  assert.ok(fp && maybe(full, fp) && !full.added.includes(fp));
});
test('tỉ lệ đo được gần công thức', () => {
  const f = build(256, 3, Array.from({ length: 40 }, (_, i) => `k${i}`));
  assert.ok(Math.abs(measured(f) - estimate(256, 3, 40)) < 0.06);
});
