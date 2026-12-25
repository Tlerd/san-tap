import { test } from 'node:test';
import assert from 'node:assert/strict';
import { byPrice, setCourtPrice } from './prices.mjs';

const freeze = (x) => {
  if (x && typeof x === 'object') Object.values(x).forEach(freeze);
  return Object.freeze(x);
};
const data = () =>
  freeze([
    { id: 'a', name: 'Cụm A', courts: [{ id: 'a1', name: 'Sân 1', price: 90000 }, { id: 'a2', name: 'Sân 2', price: 80000 }] },
    { id: 'b', name: 'Cụm B', courts: [{ id: 'b1', name: 'Sân 1', price: 100000 }] },
  ]);

test('giá mới xuất hiện trong kết quả, dữ liệu cũ không bị sửa', () => {
  const before = data();
  const after = setCourtPrice(before, 'a2', 85000);
  assert.equal(after[0].courts[1].price, 85000, 'muốn sân a2 có giá 85000');
  assert.equal(before[0].courts[1].price, 80000, 'dữ liệu cũ phải giữ 80000');
});

test('object trên đường tới sân đổi phải là object mới', () => {
  const before = data();
  const after = setCourtPrice(before, 'a2', 85000);
  assert.notEqual(after, before, 'mảng cụm phải mới');
  assert.notEqual(after[0], before[0], 'cụm A phải là object mới');
  assert.notEqual(after[0].courts, before[0].courts, 'mảng sân của cụm A phải mới');
});

test('nhánh không đổi giữ đúng object cũ, không chép sâu cả cây', () => {
  const before = data();
  const after = setCourtPrice(before, 'a2', 85000);
  assert.equal(after[1], before[1], 'cụm B không đổi: phải trả lại đúng object cũ (đừng dùng structuredClone)');
  assert.equal(after[0].courts[0], before[0].courts[0], 'sân a1 không đổi: phải là object cũ');
});

test('không có gì đổi thì trả chính mảng cũ', () => {
  const before = data();
  assert.equal(setCourtPrice(before, 'khong-co', 1), before, 'id lạ: muốn trả chính venues');
  assert.equal(setCourtPrice(before, 'b1', 100000), before, 'giá không đổi: muốn trả chính venues');
});

test('byPrice xếp tăng dần mà không đảo mảng gốc', () => {
  const courts = data()[0].courts;
  const sorted = byPrice(courts);
  assert.deepEqual(sorted.map((c) => c.id), ['a2', 'a1']);
  assert.deepEqual(courts.map((c) => c.id), ['a1', 'a2'], 'mảng gốc phải giữ thứ tự cũ');
});
