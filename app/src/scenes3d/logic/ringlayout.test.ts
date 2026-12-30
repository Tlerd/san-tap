import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildRing, ringOwner, ringPos } from './hashring.ts';
import { firstAfter, spread, walk } from './ringlayout.ts';

const gapOk = (a: number[], g: number) =>
  a.every((p, i) => a.every((q, j) => i === j || Math.min((q - p + 1) % 1, (p - q + 1) % 1) >= g - 1e-4));

describe('vòng băm trong cảnh', () => {
  it('spread giữ server cách nhau, kể cả qua điểm 0', () => {
    for (const at of [[0.5, 0.5, 0.5], [0.99, 0.01, 0.02, 0.5], [0.1, 0.11, 0.12, 0.13, 0.14, 0.15]]) assert.ok(gapOk(spread(at, 0.11), 0.11), String(spread(at, 0.11)));
    assert.deepEqual(spread([0.1, 0.6], 0.11), [0.1, 0.6]);
  });
  it('firstAfter trùng với ringOwner', () => {
    const r = buildRing(['A', 'B', 'C'], 5);
    for (let i = 0; i < 100; i++) assert.equal(firstAfter(r, ringPos(`san-${i}`))!.node, ringOwner(r, `san-${i}`));
  });
  it('walk đi theo chiều tăng và quay vòng', () => {
    const w = walk(0.9, 0.1);
    assert.ok(Math.abs(w[0] - 0.9) < 1e-9);
    assert.ok(Math.abs(w[w.length - 1] - 0.1) < 1e-9);
    assert.ok(w.some((p) => p > 0.95) && w.some((p) => p < 0.05));
  });
});
