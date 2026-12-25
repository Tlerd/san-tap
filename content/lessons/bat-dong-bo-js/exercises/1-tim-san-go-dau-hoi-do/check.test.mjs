import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSearch } from './search.mjs';

function setup() {
  let now = 0;
  let nextId = 1;
  const queue = new Map();
  const timers = {
    setTimeout: (fn, ms) => (queue.set(nextId, { fn, at: now + ms }), nextId++),
    clearTimeout: (id) => queue.delete(id),
  };
  const flush = () => new Promise((r) => setImmediate(r));
  const pass = async (ms) => {
    const end = now + ms;
    for (;;) {
      const due = [...queue].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!due) break;
      queue.delete(due[0]);
      now = due[1].at;
      due[1].fn();
      await flush();
    }
    now = end;
    await flush();
  };
  const calls = [];
  const search = (text, { signal } = {}) =>
    new Promise((resolve, reject) => calls.push({ text, signal, resolve, reject }));
  const results = [];
  const errors = [];
  const box = createSearch({ search, onResult: (t, d) => results.push([t, d]), onError: (e) => errors.push(e.message), delay: 300, timers });
  return { box, calls, results, errors, pass, flush };
}

test('gõ liền tay chỉ gửi một request, với chữ cuối cùng', async () => {
  const s = setup();
  s.box.type('c');
  await s.pass(100);
  s.box.type('ca');
  await s.pass(100);
  s.box.type('cau');
  await s.pass(299);
  assert.equal(s.calls.length, 0, 'chưa im đủ 300 ms thì chưa được gọi');
  await s.pass(1);
  assert.deepEqual(s.calls.map((c) => c.text), ['cau'], 'muốn đúng một lần gọi, với "cau"');
});

test('phím mới hủy ngay lượt đang chạy', async () => {
  const s = setup();
  s.box.type('cau');
  await s.pass(300);
  s.box.type('cau long');
  assert.equal(s.calls[0].signal?.aborted, true, 'gõ tiếp là phải abort lượt cũ, không đợi hết 300 ms');
});

test('response cũ về muộn không được hiện', async () => {
  const s = setup();
  s.box.type('cau');
  await s.pass(300);
  s.box.type('tennis');
  await s.pass(300);
  s.calls[1].resolve(['san T']);
  s.calls[0].resolve(['san C']);
  await s.flush();
  assert.deepEqual(s.results, [['tennis', ['san T']]], `chỉ lượt mới nhất được hiện, nhận ${JSON.stringify(s.results)}`);
});

test('lỗi do hủy không báo cho khách, lỗi thật thì báo', async () => {
  const s = setup();
  s.box.type('a');
  await s.pass(300);
  s.box.type('ab');
  await s.pass(300);
  s.calls[0].reject(new Error('AbortError'));
  s.calls[1].reject(new Error('HTTP 500'));
  await s.flush();
  assert.deepEqual(s.errors, ['HTTP 500'], `muốn chỉ báo HTTP 500, nhận ${JSON.stringify(s.errors)}`);
});

test('stop hủy cả đồng hồ lẫn request đang chạy', async () => {
  const s = setup();
  s.box.type('a');
  await s.pass(300);
  s.box.type('ab');
  s.box.stop();
  await s.pass(1000);
  assert.equal(s.calls.length, 1, 'sau stop, đồng hồ đang chờ không được chạy');
  assert.equal(s.calls[0].signal?.aborted, true);
});
