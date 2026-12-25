import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStream } from './reconnect.mjs';

function setup({ random = () => 0.5 } = {}) {
  let time = 0;
  const timers = new Set();
  const connections = [];
  const events = [];
  const schedule = (fn, ms) => {
    const timer = { at: time + ms, fn };
    timers.add(timer);
    return () => timers.delete(timer);
  };
  const advance = (ms) => {
    const end = time + ms;
    for (;;) {
      const next = [...timers].filter((t) => t.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!next) break;
      timers.delete(next);
      time = next.at;
      next.fn();
    }
    time = end;
  };
  const connect = (lastId, handlers) => {
    const c = { lastId, at: time, closed: false, ...handlers, close: () => (c.closed = true) };
    connections.push(c);
    return c;
  };
  const stream = createStream({
    connect, schedule, random, onEvent: (m) => events.push(m.id), baseMs: 1000, maxMs: 8000, silenceMs: 30000,
  });
  stream.start();
  return { stream, connections, events, advance, timers, now: () => time, last: () => connections.at(-1) };
}

test('giãn dần có trần và có ngẫu nhiên', () => {
  const s = setup();
  const delays = [];
  for (let i = 0; i < 6; i++) {
    const closedAt = s.now();
    s.last().onClose();
    s.advance(20000);
    delays.push(s.last().at - closedAt);
  }
  assert.deepEqual(delays, [500, 1000, 2000, 4000, 4000, 4000], 'muốn random() * min(maxMs, baseMs * 2^n)');
});

test('nhận tin thì đếm lỗi lại từ đầu', () => {
  const s = setup();
  s.last().onClose();
  s.advance(500);
  s.last().onClose();
  s.advance(1000);
  s.last().onMessage({ ping: true });
  s.last().onClose();
  s.advance(500);
  assert.equal(s.connections.length, 4, 'sau khi nhận tin, lần chờ kế phải quay về 500ms');
});

test('nối lại gửi id cuối và bỏ tin trùng', () => {
  const s = setup();
  s.last().onMessage({ id: 7, data: 'a' });
  s.last().onMessage({ id: 8, data: 'b' });
  s.last().onClose();
  s.advance(500);
  assert.equal(s.last().lastId, 8, 'phải nối lại từ id lớn nhất đã nhận');
  s.last().onMessage({ id: 8, data: 'b' });
  s.last().onMessage({ ping: true });
  s.last().onMessage({ id: 9, data: 'c' });
  assert.deepEqual(s.events, [7, 8, 9]);
});

test('im lặng quá lâu thì tự đóng và mở lại, ping giữ kết nối', () => {
  const s = setup();
  s.advance(29000);
  s.last().onMessage({ ping: true });
  s.advance(29000);
  assert.equal(s.connections.length, 1, 'ping phải đặt lại đồng hồ canh');
  s.advance(1500);
  assert.equal(s.connections[0].closed, true, 'quá silenceMs phải close kết nối cũ');
  assert.equal(s.connections.length, 2);
});

test('callback của kết nối cũ không được làm gì', () => {
  const s = setup();
  const old = s.last();
  old.onClose();
  s.advance(500);
  old.onClose();
  old.onMessage({ id: 1, data: 'cũ' });
  s.advance(5000);
  assert.equal(s.connections.length, 2, 'đóng hai lần không được sinh thêm kết nối');
  assert.deepEqual(s.events, []);
});

test('stop dừng hẳn', () => {
  const s = setup();
  s.stream.stop();
  s.advance(100000);
  assert.equal(s.connections.length, 1);
  assert.equal(s.last().closed, true);
  assert.equal(s.timers.size, 0, 'phải hủy mọi hẹn');
});
