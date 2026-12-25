import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createQueryCache } from './query-cache.mjs';

function setup() {
  const calls = [];
  let time = 0;
  const fetcher = (key) =>
    new Promise((resolve, reject) => calls.push({ key, resolve, reject }));
  const cache = createQueryCache({ fetcher, now: () => time, staleMs: 1000 });
  const load = async (key, value) => {
    const { refreshing } = cache.read(key);
    calls.at(-1).resolve(value);
    await refreshing;
  };
  return { cache, calls, load, tick: (ms) => (time += ms) };
}

test('còn tươi thì dùng ngay, không gọi mạng', async () => {
  const { cache, calls, load, tick } = setup();
  await load('slots?court=3', ['19:00']);
  tick(999);
  assert.deepEqual(cache.read('slots?court=3'), { data: ['19:00'], refreshing: null });
  assert.equal(calls.length, 1, 'trong hạn staleMs không được tải lại');
});

test('đã cũ thì trả bản cũ ngay và tải ngầm', async () => {
  const { cache, calls, load, tick } = setup();
  await load('slots?court=3', ['19:00']);
  tick(1000);
  const { data, refreshing } = cache.read('slots?court=3');
  assert.deepEqual(data, ['19:00'], 'muốn hiện ngay bản cũ trong lúc chờ');
  assert.equal(calls.length, 2, 'quá hạn thì phải tải lại');
  calls[1].resolve([]);
  await refreshing;
  assert.deepEqual(cache.peek('slots?court=3'), []);
});

test('hai nơi hỏi cùng lúc chỉ có một request', () => {
  const { cache, calls } = setup();
  const a = cache.read('slots?court=3');
  const b = cache.read('slots?court=3');
  assert.equal(calls.length, 1, 'phải gộp request đang bay, muốn 1 lời gọi');
  assert.equal(a.refreshing, b.refreshing, 'người hỏi sau nhận chính promise đó');
});

test('invalidate làm cũ theo tiền tố mà không xóa trắng', async () => {
  const { cache, calls, load } = setup();
  await load('slots?court=3', ['19:00']);
  await load('matches', ['trận 1']);
  cache.invalidate('slots');
  assert.deepEqual(cache.peek('slots?court=3'), ['19:00'], 'dữ liệu cũ phải còn để hiện');
  assert.ok(cache.read('slots?court=3').refreshing, 'khóa đã invalidate phải tải lại');
  assert.equal(cache.read('matches').refreshing, null, 'khóa khác tiền tố không bị đụng');
});

test('response gửi trước invalidate không được ghi đè', async () => {
  const { cache, calls } = setup();
  const before = cache.read('slots?court=3');
  cache.invalidate('slots');
  const after = cache.read('slots?court=3');
  assert.equal(calls.length, 2, 'sau invalidate không được dùng lại lượt tải cũ');
  calls[1].resolve([]);
  await after.refreshing;
  calls[0].resolve(['19:00']);
  await before.refreshing;
  assert.deepEqual(cache.peek('slots?court=3'), [], 'response thế hệ cũ về muộn phải bị bỏ');
});

test('tải lỗi thì giữ bản cũ và thử lại được', async () => {
  const { cache, calls, load, tick } = setup();
  await load('slots?court=3', ['19:00']);
  tick(2000);
  const { refreshing } = cache.read('slots?court=3');
  calls[1].reject(new Error('503'));
  await assert.rejects(refreshing);
  assert.deepEqual(cache.peek('slots?court=3'), ['19:00'], 'lỗi không được xóa dữ liệu cũ');
  cache.read('slots?court=3').refreshing.catch(() => {});
  assert.equal(calls.length, 3, 'sau lỗi phải tải lại được, đừng giữ promise hỏng');
});
