import assert from 'node:assert/strict';
import { test } from 'node:test';
import { create, overlapGuaranteed, read, tolerance, write, type Node } from './quorum-rw.logic.ts';

test('worst read is stale exactly when R + W <= N', () => {
  for (let n = 1; n <= 7; n++) for (let r = 1; r <= n; r++) for (let w = 1; w <= n; w++) {
    const up: Node[] = Array(n).fill('up');
    const s = read(write(create(n), up, w), up, r, true);
    assert.equal(s.last!.kind === 'read' && s.last!.stale, !overlapGuaranteed(n, r, w), n + ' ' + r + ' ' + w);
  }
});
test('random reads are never stale when R + W > N', () => {
  const up: Node[] = Array(5).fill('up');
  let s = create(5);
  for (let i = 0; i < 100; i++) s = read(write(s, up, 3), up, 3);
  assert.equal(s.staleReads, 0);
});
test('random reads are sometimes stale when R + W <= N', () => {
  const up: Node[] = Array(5).fill('up');
  let s = create(5);
  for (let i = 0; i < 100; i++) s = read(write(s, up, 2), up, 2);
  assert.ok(s.staleReads > 0);
});
test('not enough nodes makes the request fail', () => {
  const nodes: Node[] = ['up', 'down', 'stale'];
  assert.equal(write(create(3), nodes, 2).last!.ok, false);
  assert.equal(read(create(3), nodes, 2).last!.ok, true);
  assert.equal(read(create(3), nodes, 3).last!.ok, false);
});
test('tolerance', () => assert.deepEqual(tolerance(5, 2, 4), { write: 1, read: 3 }));
