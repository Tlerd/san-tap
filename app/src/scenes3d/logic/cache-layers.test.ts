import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HOLD, addKey, expire, init, keyStep, purge, queries, request, touchHold, wait, write } from './cache-layers.ts';

test('lần đầu xuống database, lần sau trả từ trình duyệt', () => {
  let s = request(init());
  assert.equal(s.answered!.by, 'db');
  s = request(s);
  assert.equal(s.answered!.by, 'browser');
  assert.equal(s.dbReads, 1);
  assert.equal(request(wait(s)).answered!.by, 'cdn');
});
test('sửa giá: trình duyệt vẫn cũ, purge không cứu được', () => {
  const s = request(purge(write(request(init()))));
  assert.deepEqual(s.answered, { by: 'browser', price: 99 });
  assert.equal(request(wait(s)).answered!.price, 149);
});
test('quên xóa key Redis thì giá cũ sống lâu hơn', () => {
  const s = request(wait(write({ ...request(init()), delOnWrite: false }), 70));
  assert.deepEqual(s.answered, { by: 'redis', price: 99 });
});
test('khóa chỉ có đường dẫn làm khách thấy giá hội viên', () => {
  assert.equal(keyStep(keyStep(init({ mode: 'key' }))).answered!.price, 80);
  assert.equal(keyStep(keyStep({ ...init({ mode: 'key' }), keyMode: 'tier' })).answered!.price, 100);
});
test('single-flight giảm 600 query còn bằng số instance', () => {
  assert.equal(queries(false, 6), 600);
  assert.equal(queries(true, 6), 6);
  assert.ok(expire(init()).expired);
});
test('đuổi key theo chính sách', () => {
  const full = (policy: string) => addKey(addKey(init({ mode: 'redis', policy })));
  assert.ok(!full('allkeys-lru').slots.some((e) => e.key === HOLD));
  assert.ok(!full('volatile-lru').slots.some((e) => e.key === HOLD));
  assert.ok(full('noeviction').refused);
  assert.ok(addKey(touchHold(addKey(init({ mode: 'redis' })))).slots.some((e) => e.key === HOLD));
});
