/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, SSD_OVER_RAM, compose, humanTime, judgeGuess, logFraction, realTime } from './latency-ladder.logic.ts';

test('các bậc tăng dần và SSD gấp RAM 1000 lần', () => {
  for (let i = 1; i < LEVELS.length; i++) assert.ok(LEVELS[i].ns > LEVELS[i - 1].ns);
  assert.equal(SSD_OVER_RAM, 1000);
});

test('đổi sang thời gian người', () => {
  assert.equal(humanTime(1), '1 giây');
  assert.equal(humanTime(100), '1,7 phút');
  assert.equal(humanTime(100_000), '1,2 ngày');
  assert.equal(humanTime(150_000_000), '4,8 năm');
  assert.equal(realTime(500_000), '500 µs');
});

test('đoán và thang log', () => {
  assert.equal(judgeGuess(100), 'thap');
  assert.equal(judgeGuess(500), 'dung');
  assert.equal(judgeGuess(2000), 'dung');
  assert.equal(judgeGuess(100_000), 'cao');
  assert.equal(logFraction(150_000_000), 1);
  assert.ok(logFraction(1) > 0);
});

test('ghép request: phần trội nhất', () => {
  const r = compose({ ram: 1000, dc: 2 });
  assert.equal(r.total, 1_100_000);
  assert.equal(r.dominant?.id, 'dc');
  assert.ok(Math.abs(r.parts.reduce((a, p) => a + p.share, 0) - 1) < 1e-9);
  assert.deepEqual(compose({}), { total: 0, parts: [], dominant: null });
});
