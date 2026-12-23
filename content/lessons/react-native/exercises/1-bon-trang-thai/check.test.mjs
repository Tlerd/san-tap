import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialState, reducer } from './availability.mjs';

const run = (...actions) => actions.reduce((s, a) => reducer(Object.freeze(s), a), initialState);
const load = (requestId) => ({ type: 'load', requestId });
const ok = (requestId, slots) => ({ type: 'success', requestId, slots });
const fail = (requestId) => ({ type: 'failure', requestId, message: 'Mất mạng' });

test('có giờ trống thì ready', () => {
  const s = run(load(1), ok(1, ['19:00']));
  assert.equal(s.status, 'ready', `muốn status ready, nhận ${s.status}`);
  assert.deepEqual(s.slots, ['19:00']);
});

test('không có giờ nào thì empty, không phải ready', () => {
  const s = run(load(1), ok(1, []));
  assert.equal(s.status, 'empty', `muốn status empty, nhận ${s.status}`);
});

test('lỗi mạng là error, không trông như hết giờ', () => {
  const s = run(load(1), fail(1));
  assert.equal(s.status, 'error', `muốn status error, nhận ${s.status}`);
  assert.equal(s.error, 'Mất mạng');
});

test('tải ngày mới thì xóa giờ và lỗi của ngày cũ', () => {
  const s = run(load(1), ok(1, ['19:00']), load(2), fail(2), load(3));
  assert.equal(s.status, 'loading', `muốn status loading, nhận ${s.status}`);
  assert.deepEqual(s.slots, [], 'slots của ngày cũ phải bị xóa');
  assert.equal(s.error, null, 'error cũ phải bị xóa');
});

test('response cũ về muộn không ghi đè', () => {
  const s = run(load(1), load(2), ok(2, ['08:00']), ok(1, ['19:00']));
  assert.deepEqual(s.slots, ['08:00'], `response của request 1 đã ghi đè: ${JSON.stringify(s.slots)}`);
});

test('lỗi của request cũ cũng bị bỏ qua', () => {
  const s = run(load(1), load(2), fail(1));
  assert.equal(s.status, 'loading', `request 2 còn đang chạy, nhận ${s.status}`);
});

test('action lạ trả đúng state cũ', () => {
  const s = run(load(1));
  assert.equal(reducer(s, { type: 'khac' }), s);
});
