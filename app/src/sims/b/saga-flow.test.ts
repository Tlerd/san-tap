import assert from 'node:assert/strict';
import { test } from 'node:test';
import { run } from './saga-flow.logic.ts';

test('success: every step done', () => assert.deepEqual(run({ style: 'orchestration', failAt: null, flakyComp: null }).at(-1)!.states, ['xong', 'xong', 'xong', 'xong']));
test('compensations run in reverse order', () => {
  const texts = run({ style: 'orchestration', failAt: 3, flakyComp: null }).map((e) => e.text).filter((t) => t.startsWith('Đã '));
  assert.deepEqual(texts, ['Đã gửi tin hủy cho chủ sân.', 'Đã nhả tiền đã giữ.', 'Đã hủy booking.']);
});
test('both styles end in the same state', () => {
  const end = (style: 'orchestration' | 'choreography') => run({ style, failAt: 2, flakyComp: null }).at(-1)!.states;
  assert.deepEqual(end('choreography'), end('orchestration'));
  assert.deepEqual(end('choreography'), ['đã bù', 'đã bù', 'lỗi', 'chờ']);
});
test('a failing compensation is retried until it works', () => {
  const ev = run({ style: 'choreography', failAt: 2, flakyComp: 1 });
  assert.equal(ev.filter((e) => e.states[1] === 'bù lỗi').length, 2);
  assert.equal(ev.at(-1)!.states[1], 'đã bù');
});
test('failing the first step needs no compensation', () => assert.ok(!run({ style: 'orchestration', failAt: 0, flakyComp: null }).some((e) => e.states.includes('đang bù'))));
