import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mount } from './store.mjs';

const counter = (use) => {
  const [count, set] = use(0);
  const [name, setName] = use('Sân 1');
  return { count, set, name, setName };
};

test('mỗi hook giữ state riêng theo thứ tự gọi', () => {
  const root = mount(counter);
  assert.equal(root.view.count, 0);
  assert.equal(root.view.name, 'Sân 1', 'hook thứ hai phải có giá trị của riêng nó');
  root.view.setName('Sân 2');
  root.flush();
  assert.deepEqual([root.view.count, root.view.name], [0, 'Sân 2']);
});

test('state là ảnh chụp: set không đổi ngay, hai lần set giá trị chỉ cộng 1', () => {
  const root = mount(counter);
  const { count, set } = root.view;
  set(count + 1);
  set(count + 1);
  assert.equal(root.view.count, 0, 'trước flush, giao diện vẫn là ảnh cũ');
  assert.equal(root.renders, 1, 'set không được render ngay');
  root.flush();
  assert.equal(root.view.count, 1);
});

test('hàm cập nhật cộng dồn và cả lô chỉ render một lần', () => {
  const root = mount(counter);
  root.view.set((n) => n + 1);
  root.view.set((n) => n + 1);
  root.view.setName('B');
  root.flush();
  assert.equal(root.view.count, 2);
  assert.equal(root.renders, 2, `muốn 2 lần render, nhận ${root.renders}`);
});

test('giá trị không đổi thì không render lại', () => {
  const root = mount(counter);
  root.view.set(0);
  root.view.set((n) => n + 1);
  root.view.set((n) => n - 1);
  root.flush();
  assert.equal(root.renders, 1, 'kết quả cuối giống cũ thì không render');
});

test('set giữ nguyên qua các lần render và gọi từ ảnh cũ vẫn đúng', () => {
  const root = mount(counter);
  const { set } = root.view;
  set(5);
  root.flush();
  assert.equal(root.view.set, set, 'muốn cùng một hàm set');
  set((n) => n + 1);
  root.flush();
  assert.equal(root.view.count, 6);
});
