import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ParseError, array, int, object, oneOf, str } from './schema.mts';

const fails = (schema, input, path) =>
  assert.throws(
    () => schema(input),
    (e) => e instanceof ParseError && e.path === path,
    `muốn ParseError ở "${path}" với ${JSON.stringify(input) ?? String(input)}`,
  );

const Item = object({ name: str, price: int, status: oneOf('free', 'taken') });
const Board = object({ date: str, items: array(Item) });

test('int từ chối chuỗi, số lẻ, NaN', () => {
  assert.equal(int(5), 5);
  for (const bad of ['5', 1.5, NaN, null]) fails(int, bad, '');
});

test('oneOf chỉ nhận giá trị đã khai', () => {
  assert.equal(oneOf('a', 'b')('b'), 'b');
  fails(oneOf('a', 'b'), 'c', '');
});

test('object bỏ field lạ và giữ field đã khai', () => {
  const input = { name: 'Sân 1', price: 90000, status: 'free', role: 'admin' };
  assert.deepEqual(Item(input), { name: 'Sân 1', price: 90000, status: 'free' }, 'field lạ "role" không được lọt qua');
});

test('object từ chối null, mảng và thiếu field', () => {
  fails(object({}), null, '');
  fails(object({}), [], '');
  fails(Item, { name: 'Sân 1', status: 'free' }, 'price');
});

test('array từ chối thứ không phải mảng', () => {
  fails(array(str), { length: 0 }, '');
  assert.deepEqual(array(str)(['a']), ['a']);
});

test('lỗi sâu chỉ đúng đường dẫn', () => {
  const good = { name: 'Sân 1', price: 90000, status: 'free' };
  fails(Board, { date: '2027-03-05', items: [good, { ...good, price: '90000' }] }, 'items.1.price');
});
