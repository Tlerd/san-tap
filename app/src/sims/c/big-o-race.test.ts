import assert from 'node:assert/strict';
import { test } from 'node:test';
import { duration, formula, steps } from './big-o-race.logic.ts';

test('đếm thật khớp công thức', () => {
  for (const n of [10, 100, 1000]) {
    assert.equal(steps('scan', n).steps, n);
    assert.equal(steps('nested', n).steps, (n * (n - 1)) / 2);
    assert.ok(steps('binary', n).steps <= formula('binary', n));
    assert.ok(steps('sort', n).steps <= formula('sort', n));
    assert.ok(steps('map', n).steps < 4);
    assert.equal(steps('scan', n).measured, true);
  }
});
test('n lớn dùng công thức', () => {
  assert.deepEqual(steps('nested', 1_000_000), { steps: 499999500000, measured: false });
  assert.equal(duration(499999500000), '83 phút');
});
