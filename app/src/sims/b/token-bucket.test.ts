import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advance, create, edgeBurst, send, windowMs } from './token-bucket.logic.ts';

const c = { rate: 2, burst: 10 };
test('burst is allowed, then rejected with Retry-After', () => {
  const s = send(create(c), c, 11);
  assert.equal(s.last!.bucketOk, 10);
  assert.equal(s.last!.bucketRetry, 1);
  assert.equal(s.last!.windowRetry, 5);
});
test('bucket refills at the rate and never above the burst', () => {
  const empty = send(create(c), c, 10);
  assert.equal(advance(empty, c, 500).tokens, 1);
  assert.equal(advance(empty, c, 60000).tokens, 10);
});
test('many small steps refill like one big step', () => {
  let s = send(create(c), c, 10);
  for (let i = 0; i < 5; i++) s = advance(s, c, 100);
  assert.equal(send(s, c, 1).last!.bucketOk, 1);
});
test('slow rate gives a longer Retry-After', () => {
  const slow = { rate: 0.2, burst: 1 };
  assert.equal(send(create(slow), slow, 2).last!.bucketRetry, 5);
});
test('fixed window passes twice the limit at the edge', () => {
  const s = edgeBurst(create(c), c);
  assert.equal(windowMs(c), 5000);
  assert.equal(s.last!.windowOk, 20);
  assert.equal(s.last!.bucketOk, 10);
});
