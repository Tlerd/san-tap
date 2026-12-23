import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dbLoad, simulate, summary } from './cache-stampede.logic.ts';

const hot = { keys: 1, totalQps: 500 };
test('plain: every miss of a hot key hits the database', () => assert.equal(summary(simulate({ ...hot, mode: 'plain' })).peak, 500));
test('single-flight: one query per expiry', () => assert.equal(summary(simulate({ ...hot, mode: 'single-flight' })).peak, 1));
test('stale-while-revalidate: one query and every request served from cache', () => {
  const s = summary(simulate({ ...hot, mode: 'swr' }));
  assert.equal(s.peak, 1);
  assert.equal(s.hitRatio, 1);
});
test('jitter spreads the expiry of many keys, but not of one hot key', () => {
  const many = { keys: 100, totalQps: 1000 };
  assert.ok(summary(simulate({ ...many, mode: 'jitter' })).peak < summary(simulate({ ...many, mode: 'plain' })).peak / 2);
  assert.equal(summary(simulate({ ...hot, mode: 'jitter' })).peak, 500);
});
test('remaining database load', () => assert.ok(Math.abs(dbLoad(1000, 0.95) - 50) < 1e-9));
