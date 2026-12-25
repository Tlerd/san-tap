import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFavorites } from './favorites.mjs';

function setup(initial = ['a']) {
  const sent = [];
  const send = (command) =>
    new Promise((resolve, reject) => sent.push({ command, ok: resolve, fail: (m) => reject(new Error(m)) }));
  return { fav: createFavorites({ initial, send }), sent };
}

test('bấm là thấy ngay và gửi đúng lệnh', async () => {
  const { fav, sent } = setup();
  const p = fav.toggle('b');
  assert.deepEqual(fav.view(), ['a', 'b']);
  assert.equal(fav.pending(), 1);
  assert.deepEqual(sent[0].command, { courtId: 'b', on: true });
  sent[0].ok();
  await p;
  assert.deepEqual(fav.view(), ['a', 'b']);
  assert.equal(fav.pending(), 0);
});

test('lệnh đầu lỗi không được xóa lệnh sau', async () => {
  const { fav, sent } = setup();
  const b = fav.toggle('b');
  const c = fav.toggle('c');
  sent[0].fail('Hết chỗ lưu');
  await b;
  assert.deepEqual(fav.view(), ['a', 'c'], 'chỉ rút lệnh b, tim của c phải còn');
  assert.equal(fav.error(), 'Hết chỗ lưu');
  sent[1].ok();
  await c;
  assert.deepEqual(fav.view(), ['a', 'c']);
});

test('bấm hai lần khi đang chờ là bật rồi tắt', () => {
  const { fav, sent } = setup();
  fav.toggle('b');
  fav.toggle('b');
  assert.deepEqual(sent.map((s) => s.command.on), [true, false], 'lệnh thứ hai đảo trạng thái đang hiển thị');
  assert.deepEqual(fav.view(), ['a']);
});

test('lệnh tắt bị từ chối thì sân vẫn bật', async () => {
  const { fav, sent } = setup();
  const p = fav.toggle('a');
  assert.deepEqual(fav.view(), []);
  sent[0].fail('Lỗi mạng');
  await p;
  assert.deepEqual(fav.view(), ['a']);
});

test('response về lộn thứ tự thì lệnh gửi sau vẫn thắng', async () => {
  const { fav, sent } = setup();
  const on = fav.toggle('b');
  const off = fav.toggle('b');
  sent[1].ok();
  await off;
  sent[0].ok();
  await on;
  assert.deepEqual(fav.view(), ['a'], 'lệnh bật về muộn không được lật lại lệnh tắt');
});

test('lệnh mới xóa lỗi cũ', async () => {
  const { fav, sent } = setup();
  const p = fav.toggle('b');
  sent[0].fail('x');
  await p;
  fav.toggle('c');
  assert.equal(fav.error(), null);
});
