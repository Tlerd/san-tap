import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClock } from './clock.mjs';

const debounce = (clock, fn, ms) => {
  let id;
  return (value) => {
    clock.clearTimeout(id);
    id = clock.setTimeout(() => fn(value), ms);
  };
};

test('chưa tới hạn thì chưa chạy, đúng hạn thì chạy', () => {
  const clock = createClock();
  const log = [];
  clock.setTimeout(() => log.push('x'), 3400);
  clock.advance(3399);
  assert.deepEqual(log, [], 'chạy sớm trước hạn 3400');
  clock.advance(1);
  assert.deepEqual(log, ['x']);
});

test('chạy theo hạn, cùng hạn theo thứ tự đặt, now() đúng lúc chạy', () => {
  const clock = createClock();
  const log = [];
  const note = (name) => () => log.push(`${name}@${clock.now()}`);
  clock.setTimeout(note('cham'), 200);
  clock.setTimeout(note('a'), 100);
  clock.setTimeout(note('b'), 100);
  clock.advance(500);
  assert.deepEqual(log, ['a@100', 'b@100', 'cham@200']);
  assert.equal(clock.now(), 500, 'sau khi tua, now() phải bằng mốc cuối');
});

test('hẹn đặt trong callback cũng chạy trong cùng lần tua', () => {
  const clock = createClock();
  const log = [];
  clock.setTimeout(() => {
    clock.setTimeout(() => log.push(clock.now()), 50);
    clock.setTimeout(() => log.push('ngoài hạn'), 5000);
  }, 100);
  clock.advance(200);
  assert.deepEqual(log, [150]);
});

test('debounce: chỉ lần gõ cuối được chạy, 300 ms sau nó', () => {
  const clock = createClock();
  const log = [];
  const search = debounce(clock, (q) => log.push(`${q}@${clock.now()}`), 300);
  search('c');
  clock.advance(200);
  search('ca');
  clock.advance(299);
  assert.deepEqual(log, [], 'hẹn cũ phải bị hủy, hẹn mới chưa tới hạn');
  clock.advance(1);
  assert.deepEqual(log, ['ca@500']);
});
