import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reducer, view } from './join.mjs';

const start = { serverCount: 5, capacity: 10, joined: false, pendingId: null, error: null };
const run = (from, ...actions) => actions.reduce((s, a) => reducer(Object.freeze(s), a), from);
const join = { type: 'join', requestId: 'r1' };
const accepted = { type: 'accepted', requestId: 'r1', count: 6 };
const rejected = { type: 'rejected', requestId: 'r1', message: 'Trận đã đầy' };
const show = (s) => view(s);

test('bấm vào là thấy ngay 6 và đang chờ', () => {
  assert.deepEqual(show(run(start, join)), { count: 6, joined: true, busy: true });
});

test('server nhận thì dùng số của server', () => {
  const s = run(start, join, { ...accepted, count: 8 });
  assert.deepEqual(show(s), { count: 8, joined: true, busy: false }, 'sau accepted phải hiện số server trả về');
});

test('bị từ chối thì hoàn lại và có lý do', () => {
  const s = run(start, join, rejected);
  assert.deepEqual(show(s), { count: 5, joined: false, busy: false });
  assert.equal(s.error, 'Trận đã đầy');
  assert.equal(run(s, { type: 'join', requestId: 'r2' }).error, null, 'bấm lại phải xóa lỗi cũ');
});

test('người khác rời trong lúc chờ: hoàn lại không được gán số cũ', () => {
  const s = run(start, join, { type: 'update', count: 4 });
  assert.equal(show(s).count, 5, 'đang chờ: số server 4 cộng phần của bạn là 5');
  assert.equal(show(run(s, rejected)).count, 4, 'bị từ chối: phải hiện 4, không phải số trước khi bấm');
});

test('bấm hai lần chỉ có một request', () => {
  const s = run(start, join, { type: 'join', requestId: 'r2' });
  assert.equal(s.pendingId, 'r1', 'đang chờ thì bỏ qua cú bấm thứ hai');
  assert.equal(show(s).count, 6);
});

test('trận đầy hoặc đã vào thì không gửi', () => {
  for (const from of [{ ...start, serverCount: 10 }, { ...start, joined: true }]) {
    assert.equal(run(from, join).pendingId, null, `không được gửi từ ${JSON.stringify(from)}`);
  }
});

test('số hiển thị không vượt sức chứa', () => {
  const s = run(start, join, { type: 'update', count: 10 });
  assert.equal(show(s).count, 10, 'không được hiện 11/10');
});

test('trả lời của request khác bị bỏ qua', () => {
  const s = run(start, join, { ...accepted, requestId: 'cu' }, { ...rejected, requestId: 'cu' });
  assert.equal(s.pendingId, 'r1');
  assert.equal(s.error, null);
});
