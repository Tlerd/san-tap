/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import { allInterleavings, canStep, doubleBooked, finished, initial, replay, step, visible, type Lane, type State } from './double-booking.logic.ts';

const A: Lane = 0;
const B: Lane = 1;
const race: Lane[] = [A, B, A, B, A, B, A, B];

test('không khóa: xen kẽ thì đặt trùng, chạy lần lượt thì không', () => {
  assert.ok(doubleBooked(replay('none', race)));
  const seq = replay('none', [A, A, A, A, B, B]);
  assert.equal(seq.lanes[B].status, 'refused');
  assert.ok(!doubleBooked(seq));
});

test('Read Committed: không thấy dòng chưa commit của người khác', () => {
  const s = replay('none', [A, A, A]);
  assert.equal(visible(s, A).length, 1);
  assert.equal(visible(s, B).length, 0);
});

test('FOR UPDATE: làn sau chờ, rồi thấy trùng', () => {
  let s = replay('lock', [A, A, B, B]);
  assert.equal(s.lanes[B].status, 'waiting');
  assert.ok(!canStep(s, B));
  s = [A, A, A].reduce<State>((x, l) => step(x, l as Lane), s);
  assert.equal(s.lanes[B].status, 'ready');
  assert.equal(s.lock, B);
  s = step(s, B);
  assert.equal(s.lanes[B].status, 'refused');
  assert.equal(s.lock, null);
});

test('ràng buộc: INSERT thứ hai chờ rồi lỗi 23P01', () => {
  let s = replay('constraint', [A, B, A, B, A, B]);
  assert.equal(s.lanes[B].status, 'waiting');
  s = step(s, A);
  assert.equal(s.lanes[B].status, 'error');
  assert.match(s.note, /23P01/);
  assert.ok(finished(s));
});

test('thử mọi thứ tự', () => {
  const none = allInterleavings('none');
  const lock = allInterleavings('lock');
  const constraint = allInterleavings('constraint');
  assert.ok(none.doubled > 0 && none.doubled < none.total);
  assert.equal(lock.doubled, 0);
  assert.equal(constraint.doubled, 0);
  assert.ok(lock.total > 0 && constraint.total > 0);
  assert.ok(doubleBooked(replay('none', none.example!)));
  // không có thứ tự nào kẹt: hai làn luôn đi tới cuối
  assert.equal(initial('none').rows.length, 0);
});

test('mọi đường đi đều kết thúc, không kẹt', () => {
  for (const mode of ['none', 'lock', 'constraint'] as const) {
    const walk = (s: State) => {
      const next = [A, B].filter((l) => canStep(s, l));
      if (!next.length) assert.ok(finished(s), mode);
      next.forEach((l) => walk(step(s, l)));
    };
    walk(initial(mode));
  }
});
