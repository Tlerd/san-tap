import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ApiError, createApi } from './api.mjs';

const reply = (status, text) => ({ status, ok: status >= 200 && status < 300, json: async () => JSON.parse(text) });

function setup(fetch) {
  const timers = new Set();
  const calls = [];
  const schedule = (fn, ms) => {
    const t = { fn, ms };
    timers.add(t);
    return () => timers.delete(t);
  };
  const api = createApi({
    fetch: (path, init) => (calls.push({ path, ...init }), fetch(path, init)),
    schedule,
    timeoutMs: 10000,
  });
  const fire = () => [...timers].forEach((t) => (timers.delete(t), t.fn()));
  return { api, timers, calls, fire };
}
const fails = (kind, extra = {}) => (e) => {
  assert.ok(e instanceof ApiError, `muốn ApiError, nhận ${e.name}: ${e.message}`);
  assert.equal(e.kind, kind);
  for (const [k, v] of Object.entries(extra)) assert.equal(e[k], v, k);
  return true;
};

test('gửi JSON và đọc kết quả, rồi hủy hẹn', async () => {
  const s = setup(async () => reply(201, '{"id":"b1"}'));
  assert.deepEqual(await s.api('/api/bookings', { method: 'POST', body: { start: '19:00' } }), { id: 'b1' });
  assert.equal(s.calls[0].method, 'POST');
  assert.equal(s.calls[0].body, '{"start":"19:00"}');
  assert.equal(s.calls[0].headers['content-type'], 'application/json');
  assert.ok(s.calls[0].signal, 'phải truyền signal');
  assert.equal(s.timers.size, 0, 'phải hủy hẹn khi xong');
});

test('204 không có body', async () => {
  const s = setup(async () => reply(204, ''));
  assert.equal(await s.api('/api/x', { method: 'DELETE' }), undefined);
});

test('409 là lỗi http có status và câu báo', async () => {
  const s = setup(async () => reply(409, '{"message":"Đã có người đặt"}'));
  await assert.rejects(s.api('/x'), fails('http', { status: 409, message: 'Đã có người đặt' }));
  const html = setup(async () => reply(502, '<html>'));
  await assert.rejects(html.api('/x'), fails('http', { status: 502 }));
  assert.equal(s.timers.size, 0, 'lỗi cũng phải hủy hẹn');
});

test('200 mà body hỏng là lỗi parse', async () => {
  const s = setup(async () => reply(200, '<html>'));
  await assert.rejects(s.api('/x'), fails('parse'));
});

test('rớt mạng là lỗi network', async () => {
  const s = setup(async () => {
    throw new TypeError('failed to fetch');
  });
  await assert.rejects(s.api('/x'), fails('network'));
});

test('quá hạn thì abort và báo timeout, không phải network', async () => {
  const s = setup(
    (path, { signal }) =>
      new Promise((resolve, reject) => signal?.addEventListener('abort', () => reject(new Error('AbortError')))),
  );
  const pending = s.api('/x');
  const settled = assert.rejects(pending, fails('timeout'));
  assert.equal([...s.timers][0]?.ms, 10000, 'hẹn hạn chờ đúng timeoutMs');
  s.fire();
  await settled;
});
