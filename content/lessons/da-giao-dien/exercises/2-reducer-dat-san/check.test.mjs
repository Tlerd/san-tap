import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialState, reducer } from './booking.mjs';

const run = (...actions) => actions.reduce((s, a) => reducer(Object.freeze(s), a), initialState);
const select = { type: 'select', slot: '19:00' };
const submit = { type: 'submit' };
const failed = (error, requestId = 1) => ({ type: 'failed', requestId, error });
const conflict = { kind: 'http', status: 409, message: 'Đã có người đặt' };

test('đường thành công', () => {
  const s = run(select, submit, { type: 'done', requestId: 1, booking: { id: 'b1' } });
  assert.equal(s.status, 'booked');
  assert.deepEqual(s.booking, { id: 'b1' });
});

test('không gửi khi chưa chọn, không gửi hai lần', () => {
  assert.equal(run(submit), initialState);
  const sending = run(select, submit);
  assert.equal(reducer(sending, submit), sending, 'bấm lần hai phải bị bỏ qua');
  assert.equal(reducer(sending, { type: 'select', slot: '20:00' }), sending, 'đang gửi không đổi giờ');
});

test('trả lời của lượt cũ bị bỏ qua', () => {
  const second = run(select, submit, failed({ kind: 'http', status: 500, message: 'lỗi' }), submit);
  assert.equal(second.requestId, 2);
  assert.equal(reducer(second, { type: 'done', requestId: 1, booking: {} }), second);
  assert.equal(reducer(second, failed(conflict, 1)), second);
});

test('409 bỏ giờ đã chọn và đánh dấu dữ liệu cũ', () => {
  const s = run(select, submit, failed(conflict));
  assert.deepEqual([s.status, s.slot, s.message, s.stale], ['idle', null, 'Đã có người đặt', true]);
  assert.equal(reducer(s, { type: 'slots', free: ['20:00'] }).stale, false);
});

test('timeout là chưa biết và không cho gửi lại ngay', () => {
  const s = run(select, submit, failed({ kind: 'timeout', message: 'Quá hạn' }));
  assert.deepEqual([s.status, s.slot], ['unknown', '19:00']);
  assert.equal(reducer(s, submit), s);
  assert.equal(reducer(s, select), s);
  assert.equal(reducer(s, { type: 'checked', found: { id: 'b1' } }).status, 'booked');
  assert.equal(reducer(s, { type: 'checked', found: null }).status, 'selected');
});

test('giờ đang chọn bị người khác lấy thì báo', () => {
  const s = run(select, { type: 'slots', free: ['18:00', '20:00'] });
  assert.deepEqual([s.status, s.slot, s.message], ['idle', null, 'Giờ bạn chọn vừa hết']);
  const kept = run(select);
  assert.equal(reducer(kept, { type: 'slots', free: ['19:00'] }), kept);
  const sending = run(select, submit);
  assert.equal(reducer(sending, { type: 'slots', free: [] }), sending, 'đang gửi thì chờ server trả lời');
});
