import { test } from 'node:test';
import assert from 'node:assert/strict';
import { waitFor } from './wait.mjs';

const fake = () => {
  let time = 0;
  return { now: () => time, sleep: async (ms) => { time += ms; } };
};
const readyAt = (clock, at, value) => () => {
  if (clock.now() < at) throw new Error(`chưa xong ở ${clock.now()}`);
  return value;
};

test('đúng ngay thì không ngủ chút nào', async () => {
  const clock = fake();
  assert.equal(await waitFor(() => 'ok', clock), 'ok');
  assert.equal(clock.now(), 0, 'đã ngủ dù điều kiện đúng ngay');
});

test('đi tiếp ngay khi điều kiện đúng', async () => {
  const clock = fake();
  assert.equal(await waitFor(readyAt(clock, 700, 'Chờ xác nhận'), { ...clock, timeout: 5000 }), 'Chờ xác nhận');
  assert.equal(clock.now(), 700, 'phải dừng ở lần thử đầu tiên sau khi xong');
});

test('giá trị 0 và false vẫn là thành công', async () => {
  const clock = fake();
  assert.equal(await waitFor(() => 0, clock), 0);
  assert.equal(await waitFor(() => false, clock), false);
});

test('promise bị reject cũng được thử lại', async () => {
  const clock = fake();
  const check = async () => readyAt(clock, 100, 'xong')();
  assert.equal(await waitFor(check, clock), 'xong');
});

test('hết hạn: thử lần cuối đúng hạn và giữ lỗi cuối', async () => {
  const clock = fake();
  await assert.rejects(waitFor(readyAt(clock, 9999, 1), { ...clock, timeout: 120, interval: 50 }), (error) => {
    assert.match(error.message, /timeout/, 'message phải chứa "timeout"');
    assert.equal(error.cause?.message, 'chưa xong ở 120', 'cause phải là lỗi của lần thử tại hạn');
    return true;
  });
  assert.equal(clock.now(), 120, 'không được ngủ quá hạn');
});
