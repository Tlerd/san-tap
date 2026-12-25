import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reconcile } from './reconcile.mjs';

const el = (key, name, type = 'Row') => ({ type, key, props: { name } });
const make = () => ({ reason: '' });
const first = (...elements) => reconcile([], elements, make).instances;

test('chèn lên đầu không làm chữ đã gõ đổi chủ', () => {
  const prev = first(el('an', 'An'));
  prev[0].state.reason = 'Sân đang sửa';
  const { instances, removed } = reconcile(prev, [el('binh', 'Bình'), el('an', 'An')], make);
  assert.equal(instances[1].state.reason, 'Sân đang sửa', 'state phải đi theo key "an"');
  assert.equal(instances[0].state.reason, '', 'dòng của Bình phải có state mới');
  assert.deepEqual(removed, []);
});

test('giữ state nhưng nhận props mới, không sửa prev', () => {
  const prev = first(el('a', 'cũ'));
  const { instances } = reconcile(prev, [el('a', 'mới')], make);
  assert.equal(instances[0].state, prev[0].state);
  assert.equal(instances[0].props.name, 'mới');
  assert.equal(prev[0].props.name, 'cũ', 'không được sửa instance cũ');
});

test('khác type thì bỏ state dù cùng key', () => {
  const prev = first(el('a', 'x', 'Row'));
  const { instances, removed } = reconcile(prev, [el('a', 'x', 'Card')], make);
  assert.notEqual(instances[0].state, prev[0].state);
  assert.deepEqual(removed, [prev[0]]);
});

test('không có key thì theo vị trí', () => {
  const prev = first(el(undefined, 'a'), el(undefined, 'b'));
  const { instances, removed } = reconcile(prev, [el(undefined, 'b')], make);
  assert.equal(instances[0].state, prev[0].state, 'không key: dòng ở vị trí 0 giữ state của vị trí 0');
  assert.deepEqual(removed, [prev[1]]);
});

test('key 0 không lẫn với vị trí 0', () => {
  const prev = first(el(undefined, 'a'));
  const { instances } = reconcile(prev, [el(0, 'b')], make);
  assert.notEqual(instances[0].state, prev[0].state, 'key 0 và vị trí 0 là hai danh tính khác nhau');
});

test('trùng key thì báo lỗi', () => {
  assert.throws(() => first(el('a', '1'), el('a', '2')), Error, 'hai dòng cùng key phải bị từ chối');
});
