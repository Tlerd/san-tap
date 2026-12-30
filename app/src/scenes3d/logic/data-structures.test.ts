import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { HASH_KEYS, bucketOf, cost, initial, settled, step, trace } from './data-structures.ts';

describe('data structures', () => {
  it('dò mảng tới đúng chỗ, mảng đã sắp tìm trong tối đa 5 bước', () => {
    assert.equal(trace({ kind: 'array', query: 'hit', worst: false }).visits.length, 12);
    assert.equal(trace({ kind: 'array', query: 'miss', worst: false }).visits.length, 16);
    for (const query of ['hit', 'miss'] as const) assert.ok(trace({ kind: 'binary', query, worst: false }).visits.length <= 5);
  });
  it('bảng băm: mỗi ô tối đa 2, hàm băm tệ dồn hết một ô', () => {
    const load = new Array(8).fill(0);
    for (const k of HASH_KEYS) load[bucketOf(k, false)]++;
    assert.ok(Math.max(...load) <= 2);
    assert.ok(trace({ kind: 'hash', query: 'hit', worst: true }).visits.length > 2);
    assert.ok(trace({ kind: 'hash', query: 'hit', worst: false }).visits.length <= 2);
  });
  it('cây lệch đi dài hơn cây cân', () => {
    assert.ok(trace({ kind: 'tree', query: 'hit', worst: true }).visits.length > trace({ kind: 'tree', query: 'hit', worst: false }).visits.length);
  });
  it('bloom: chưa thêm thì dừng ở bit 0, có lúc báo có nhầm', () => {
    assert.equal(trace({ kind: 'bloom', query: 'miss', worst: false }).found, false);
    assert.equal(trace({ kind: 'bloom', query: 'false', worst: false }).found, true);
  });
  it('chi phí theo n', () => {
    assert.equal(cost({ kind: 'binary', worst: false, n: 1000000 }), 20);
    assert.equal(cost({ kind: 'array', worst: false, n: 1000 }), 1000);
  });
  it('bước dừng khi xong', () => {
    let s = initial({ kind: 'graph' });
    for (let i = 0; i < 40; i++) s = step(s);
    assert.ok(settled(s));
    assert.equal(s.i, trace(s).visits.length);
  });
});
