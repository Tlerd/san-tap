import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cellOf, cellsToSearch, code, search } from './geohash-grid.logic.ts';

const q = { x: 3.9, y: 3.5 };
test('mã ô chung tiền tố theo ô cha', () => {
  const fine = code(cellOf(q, 3), 3);
  assert.equal(fine.length, 3);
  assert.equal(code(cellOf(q, 2), 2), fine.slice(0, 2));
});
test('chỉ ô của mình bỏ sót sân ngay bên kia biên, 9 ô tìm thấy', () => {
  const one = search(q, 2, false, 1);
  assert.ok(one.missed.some((v) => v.name === 'S2'));
  const nine = search(q, 2, true, 1);
  assert.equal(nine.missed.length, 0);
  assert.ok(nine.found.some((v) => v.name === 'S2'));
});
test('bán kính lớn hơn cạnh ô thì 9 ô vẫn có thể sót', () => {
  assert.ok(search(q, 4, true, 2).missed.length > 0);
});
test('góc bản đồ có ít ô hơn', () => {
  assert.equal(cellsToSearch({ x: 0.1, y: 0.1 }, 3, true).length, 4);
  assert.equal(cellsToSearch(q, 3, true).length, 9);
});
