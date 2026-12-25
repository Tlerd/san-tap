import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cost } from './fanout-feed.logic.ts';

const base = { followers: 1_000_000, posts: 5, opens: 10, threshold: 10_000 };
test('fan-out on write pays per follower per post', () => {
  const c = cost('write', base);
  assert.deepEqual([c.writes, c.extraReads, c.readsPerOpen, c.delaySeconds], [5_000_000, 0, 1, 20]);
});
test('fan-out on read writes once and pays at every open', () => {
  const c = cost('read', base);
  assert.deepEqual([c.writes, c.extraReads, c.readsPerOpen], [5, 10_000_000, 200]);
});
test('hybrid switches at the threshold', () => {
  assert.equal(cost('hybrid', base).writes, 5);
  assert.equal(cost('hybrid', { ...base, followers: 100 }).writes, 500);
  assert.equal(cost('hybrid', base).readsPerOpen, 4);
});
