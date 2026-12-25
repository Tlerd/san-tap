import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agenda } from './agenda.mjs';

const vi = { locale: 'vi', timeZone: 'Asia/Ho_Chi_Minh', messages: { other: '{n} lượt đặt' } };
const en = { locale: 'en', timeZone: 'Asia/Ho_Chi_Minh', messages: { one: '{n} booking', other: '{n} bookings' } };

test('qua nửa đêm ở Việt Nam là ngày hôm sau', () => {
  assert.deepEqual(agenda(['2026-12-25T17:30:00Z'], vi), [{ day: '2026-12-26', label: '1 lượt đặt', times: ['00:30'] }]);
});

test('ngày và giờ tăng dần dù đầu vào lộn xộn', () => {
  const got = agenda(['2026-12-26T12:00:00Z', '2026-12-25T01:00:00Z', '2026-12-26T02:00:00Z'], vi);
  assert.deepEqual(got.map((d) => [d.day, d.times]), [['2026-12-25', ['08:00']], ['2026-12-26', ['09:00', '19:00']]]);
});

test('tiếng Anh có số ít và số nhiều', () => {
  const got = agenda(['2026-12-25T01:00:00Z', '2026-12-26T01:00:00Z', '2026-12-26T02:00:00Z'], en);
  assert.deepEqual(got.map((d) => d.label), ['1 booking', '2 bookings']);
});

test('nhóm số không có câu riêng thì dùng other', () => {
  const got = agenda(['2026-12-25T01:00:00Z'], { ...en, messages: { other: '{n} bookings' } });
  assert.equal(got[0].label, '1 bookings');
});

test('vùng đổi giờ theo mùa vẫn đúng', () => {
  const got = agenda(['2026-01-15T12:00:00Z', '2026-07-15T12:00:00Z'], { ...en, timeZone: 'America/New_York' });
  assert.deepEqual(got.map((d) => d.times[0]), ['07:00', '08:00'], 'đừng tự cộng một độ lệch cố định');
});

test('nửa đêm hiện 00, không phải 24', () => {
  assert.deepEqual(agenda(['2026-12-25T17:00:00Z'], vi)[0].times, ['00:00']);
});
