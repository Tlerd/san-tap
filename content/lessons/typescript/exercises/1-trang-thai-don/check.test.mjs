import { test } from 'node:test';
import assert from 'node:assert/strict';
import { apply } from './booking.mts';

const pending = () => Object.freeze({ id: 'b1', status: 'pending', deadline: 100 });

test('xác nhận đúng hạn chỉ còn field của confirmed', () => {
  assert.deepEqual(apply(pending(), { type: 'confirm', at: 100 }), { id: 'b1', status: 'confirmed', confirmedAt: 100 }, 'đúng mốc hạn vẫn được, và không còn deadline');
});

test('xác nhận sau hạn thành hủy vì hết hạn', () => {
  assert.deepEqual(apply(pending(), { type: 'confirm', at: 101 }), { id: 'b1', status: 'cancelled', reason: 'expired' });
});

test('hủy đơn đã xác nhận không giữ confirmedAt', () => {
  const b = Object.freeze({ id: 'b1', status: 'confirmed', confirmedAt: 50 });
  assert.deepEqual(apply(b, { type: 'cancel', reason: 'mưa' }), { id: 'b1', status: 'cancelled', reason: 'mưa' });
});

test('hủy đơn đang chờ', () => {
  assert.deepEqual(apply(pending(), { type: 'cancel', reason: 'bận' }), { id: 'b1', status: 'cancelled', reason: 'bận' });
});

test('đơn đã hủy không sống lại', () => {
  const b = Object.freeze({ id: 'b1', status: 'cancelled', reason: 'mưa' });
  assert.equal(apply(b, { type: 'confirm', at: 1 }), b, 'muốn trả chính đơn đã hủy');
  assert.equal(apply(b, { type: 'cancel', reason: 'khác' }), b, 'lý do hủy cũ không bị ghi đè');
});

test('xác nhận hai lần không đổi confirmedAt', () => {
  const b = Object.freeze({ id: 'b1', status: 'confirmed', confirmedAt: 50 });
  assert.equal(apply(b, { type: 'confirm', at: 90 }), b);
});
