import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAvailability } from './availability.mjs';

const flush = () => new Promise((resolve) => setImmediate(resolve));

function setup() {
  const loads = [];
  const streams = [];
  const timers = new Set();
  const load = () => new Promise((resolve, reject) => loads.push({ resolve, reject }));
  const connect = (handlers) => {
    const s = { ...handlers, closed: false, close: () => (s.closed = true) };
    streams.push(s);
    return s;
  };
  const schedule = (fn, ms) => {
    const t = { fn, ms };
    timers.add(t);
    return () => timers.delete(t);
  };
  const store = createAvailability({ load, connect, schedule, retryMs: 3000 });
  const tick = () => [...timers].forEach((t) => (timers.delete(t), t.fn()));
  const answer = async (i, free) => (loads[i].resolve(free), await flush());
  return { store, loads, streams, timers, tick, answer };
}

test('tải khi bắt đầu, báo người nghe, giữ cùng object', async () => {
  const s = setup();
  let calls = 0;
  const off = s.store.subscribe(() => calls++);
  assert.deepEqual(s.store.get(), { free: [], stale: true });
  s.store.start();
  await s.answer(0, ['19:00']);
  assert.deepEqual(s.store.get(), { free: ['19:00'], stale: false });
  assert.equal(s.store.get(), s.store.get(), 'get phải trả cùng object khi chưa đổi');
  assert.equal(calls, 1);
  off();
});

test('câu trả lời cũ đến muộn không đè câu mới', async () => {
  const s = setup();
  s.store.start();
  s.streams[0].onChange();
  await s.answer(1, ['20:00']);
  await s.answer(0, ['19:00', '20:00']);
  assert.deepEqual(s.store.get().free, ['20:00']);
});

test('tải lỗi thì giữ danh sách và đánh dấu cũ', async () => {
  const s = setup();
  s.store.start();
  await s.answer(0, ['19:00']);
  const again = s.store.reload();
  s.loads[1].reject(new Error('mạng'));
  await again;
  assert.deepEqual(s.store.get(), { free: ['19:00'], stale: true });
});

test('mất luồng thì nối lại sau retryMs và tải lại', async () => {
  const s = setup();
  s.store.start();
  await s.answer(0, ['19:00']);
  s.streams[0].onChange();
  s.streams[0].onClose();
  await s.answer(1, ['21:00']);
  assert.deepEqual(s.store.get(), { free: ['19:00'], stale: true }, 'lượt tải dở không được xóa dấu cũ');
  assert.equal([...s.timers][0]?.ms, 3000);
  s.tick();
  assert.equal(s.streams.length, 2);
  await s.answer(2, ['20:00']);
  assert.deepEqual(s.store.get(), { free: ['20:00'], stale: false });
});

test('callback của luồng cũ bị bỏ qua', () => {
  const s = setup();
  s.store.start();
  s.streams[0].onClose();
  s.tick();
  const count = s.loads.length;
  s.streams[0].onChange();
  s.streams[0].onClose();
  assert.equal(s.loads.length, count);
  assert.equal(s.timers.size, 0, 'luồng cũ đóng lần nữa không được hẹn thêm');
});

test('stop dọn sạch', async () => {
  const s = setup();
  s.store.start();
  s.streams[0].onClose();
  s.store.stop();
  await s.answer(0, ['19:00']);
  assert.equal(s.timers.size, 0, 'phải hủy hẹn nối lại');
  assert.deepEqual(s.store.get().free, [], 'bỏ câu trả lời đến sau stop');
});
