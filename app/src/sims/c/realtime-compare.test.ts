import assert from 'node:assert/strict';
import { test } from 'node:test';
import { simulate, summary } from './realtime-compare.logic.ts';

const c = { seed: 1, interval: 3, drop: false, resume: true };
test('không rớt mạng: mọi cách đều nhận đủ, SSE một request', () => {
  for (const m of ['short', 'long', 'sse', 'ws'] as const) assert.equal(summary(simulate(m, c)).delivered, 5, m);
  assert.equal(summary(simulate('sse', c)).requests, 1);
  assert.equal(summary(simulate('short', c)).requests, 10);
  assert.ok(summary(simulate('short', c)).wasted > 0);
  assert.ok(summary(simulate('short', c)).delay! > summary(simulate('long', c)).delay!);
});
test('rớt mạng: không gửi id thì SSE và WS mất sự kiện, polling không mất', () => {
  const off = { ...c, drop: true, resume: false };
  assert.ok(summary(simulate('ws', off)).lost >= 1);
  assert.equal(summary(simulate('ws', { ...off, resume: true })).lost, 0);
  assert.equal(summary(simulate('short', off)).lost, 0);
  assert.equal(summary(simulate('long', off)).lost, 0);
  assert.equal(summary(simulate('sse', off)).requests, 2);
});
