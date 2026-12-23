import assert from 'node:assert/strict';
import { test } from 'node:test';
import { run } from './lease-fencing.logic.ts';

test('short pause: nothing goes wrong', () => assert.equal(run({ ttl: 10, pause: 0, fencing: false }).outcome, 'ok'));
test('pause that ends exactly at the TTL is still inside the lease', () => assert.equal(run({ ttl: 10, pause: 6, fencing: false }).outcome, 'ok'));
test('zombie write is accepted without fencing', () => {
  const r = run({ ttl: 10, pause: 20, fencing: false });
  assert.equal(r.outcome, 'zombie-accepted');
  assert.equal(r.events.at(-1)!.data, 'do Worker 1 ghi');
});
test('zombie write is refused with fencing', () => {
  const r = run({ ttl: 10, pause: 20, fencing: true });
  assert.equal(r.outcome, 'zombie-refused');
  assert.equal(r.events.at(-1)!.data, 'do Worker 2 ghi');
});
test('late write before worker 2 writes: storage has not seen the new token yet', () => {
  const r = run({ ttl: 10, pause: 8, fencing: true });
  assert.equal(r.outcome, 'overlap');
  assert.equal(r.events.at(-1)!.data, 'do Worker 2 ghi');
});
