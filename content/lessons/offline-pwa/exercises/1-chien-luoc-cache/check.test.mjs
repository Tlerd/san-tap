import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRouter } from './router.mjs';

const response = (body, ok = true) => ({ body, ok, clone: () => ({ ...response(body, ok), copy: true }) });
const request = (path, method = 'GET', mode = 'cors') => ({ url: `https://san.test${path}`, method, mode });

function setup() {
  const stores = new Map();
  const open = async (n) => {
    if (!stores.has(n)) stores.set(n, new Map());
    const store = stores.get(n);
    return { match: async (url) => store.get(url), put: async (url, res) => void store.set(url, res) };
  };
  const caches = { open, keys: async () => [...stores.keys()], delete: async (n) => stores.delete(n) };
  const calls = [];
  const net = { online: true, ok: true, body: 'v1' };
  const fetch = async (r) => {
    calls.push(r.url);
    if (!net.online) throw new TypeError('offline');
    return response(net.body, net.ok);
  };
  const stored = () => [...stores.values()].flatMap((s) => [...s.keys()]);
  return { router: createRouter({ caches, fetch, version: 2 }), caches, calls, net, stored, stores };
}

test('file trong assets chỉ tải một lần và lưu bản clone', async () => {
  const s = setup();
  const first = await s.router.handle(request('/assets/app.3f.js'));
  assert.equal(first.copy, undefined, 'trả response gốc cho trang');
  const second = await s.router.handle(request('/assets/app.3f.js'));
  assert.equal(second.copy, true, 'bản trong cache phải là clone');
  assert.equal(s.calls.length, 1);
});

test('response lỗi không được lưu', async () => {
  const s = setup();
  s.net.ok = false;
  await s.router.handle(request('/assets/app.3f.js'));
  assert.deepEqual(s.stored(), [], 'không lưu response có ok = false');
});

test('trang điều hướng hỏi mạng trước', async () => {
  const s = setup();
  await s.router.handle(request('/lich', 'GET', 'navigate'));
  s.net.body = 'v2';
  const res = await s.router.handle(request('/lich', 'GET', 'navigate'));
  assert.equal(res.body, 'v2', 'sau khi deploy phải thấy HTML mới');
});

test('mất mạng thì trả trang offline', async () => {
  const s = setup();
  await (await s.caches.open('app-2')).put('/offline.html', response('trang offline'));
  s.net.online = false;
  assert.equal((await s.router.handle(request('/lich', 'GET', 'navigate'))).body, 'trang offline');
});

test('API và lệnh ghi không vào cache', async () => {
  const s = setup();
  await s.router.handle(request('/api/me/bookings'));
  await s.router.handle(request('/api/me/bookings'));
  await s.router.handle(request('/assets/upload', 'POST'));
  assert.equal(s.calls.length, 3, 'mỗi lần đều phải ra mạng');
  assert.deepEqual(s.stored(), []);
});

test('activate xóa cache cũ của app, giữ cache khác', async () => {
  const s = setup();
  for (const n of ['app-1', 'app-2', 'fonts']) await s.caches.open(n);
  await s.router.activate();
  assert.deepEqual([...s.stores.keys()], ['app-2', 'fonts']);
});
