import { test } from 'node:test';
import assert from 'node:assert/strict';
import { streamPage } from './stream-page.mjs';

const settle = () => new Promise((r) => setImmediate(r));

function deferred() {
  let resolve, reject;
  const promise = new Promise((a, b) => ((resolve = a), (reject = b)));
  return { promise, resolve, reject };
}

function setup() {
  const out = [];
  const info = deferred();
  const slots = deferred();
  const deadline = deferred();
  const started = [];
  const part = (id, d) => ({ id, fallback: '...', load: () => (started.push(id), d.promise) });
  const done = streamPage({
    head: '<main>',
    tail: '</main>',
    parts: [part('info', info), part('slots', slots)],
    write: (chunk) => out.push(chunk),
    deadline: deadline.promise,
  });
  done.catch(() => {});
  return { out, info, slots, deadline, started, done };
}

test('khung đi ngay, trước khi có dữ liệu', () => {
  const { out } = setup();
  assert.deepEqual(out, ['<main><div id="info">...</div><div id="slots">...</div>'], 'phải ghi khung trước mọi await');
});

test('các phần tải song song', () => {
  const { started } = setup();
  assert.deepEqual(started, ['info', 'slots'], 'cả hai load phải được gọi ngay, không đợi nhau');
});

test('phần xong trước đi trước', async () => {
  const { out, info, slots, done } = setup();
  slots.resolve('<ul>19:00</ul>');
  await settle();
  assert.equal(out[1], '<template data-for="slots"><ul>19:00</ul></template>', 'slots xong trước thì ghi ngay, không chờ info');
  info.resolve('<h1>Sân 3</h1>');
  await done;
  assert.deepEqual(out.slice(2), ['<template data-for="info"><h1>Sân 3</h1></template>', '</main>']);
});

test('một phần lỗi không làm hỏng trang', async () => {
  const { out, info, slots, done } = setup();
  info.reject(new Error('db'));
  slots.resolve('ok');
  await done;
  assert.ok(out.includes('<template data-for="info"><p>Chưa tải được</p></template>'), 'phần lỗi phải có thông báo tại chỗ');
  assert.equal(out.at(-1), '</main>');
});

test('hết giờ thì đóng trang, phần về muộn bị bỏ', async () => {
  const { out, info, slots, deadline, done } = setup();
  info.resolve('ok');
  await settle();
  deadline.resolve();
  await settle();
  assert.equal(out.at(-1), '</main>', 'hết giờ phải ghi tail, không chờ tiếp');
  assert.equal(out.at(-2), '<template data-for="slots"><p>Chưa tải được</p></template>');
  const length = out.length;
  slots.resolve('muộn');
  await done;
  await settle();
  assert.equal(out.length, length, 'không ghi gì sau tail');
});
