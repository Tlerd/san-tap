import test from 'node:test';
import assert from 'node:assert/strict';
import { dispatch, delegate } from './events.mjs';

const node = (name, parent = null, data = {}) => ({ name, parent, data, listeners: [] });
const on = (n, fn, capture, type = 'click') => n.listeners.push({ type, fn, capture });

function tree(log) {
  const page = node('page');
  const grid = node('grid', page);
  const cell = node('cell', grid, { slot: '19:00' });
  const text = node('text', cell);
  for (const n of [page, grid, cell]) {
    on(n, () => log.push(`${n.name}:bubble`), false);
    on(n, () => log.push(`${n.name}:capture`), true);
  }
  return { page, grid, cell, text };
}

test('capture đi xuống, bubble đi lên', () => {
  const log = [];
  dispatch(tree(log).cell, 'click');
  assert.deepEqual(log, ['page:capture', 'grid:capture', 'cell:capture', 'cell:bubble', 'grid:bubble', 'page:bubble'], 'thứ tự: từ gốc xuống target rồi mới ngược lên, dù listener được gắn theo thứ tự khác');
});

test('target và currentTarget khác nhau, đúng loại sự kiện', () => {
  const t = tree([]);
  const seen = [];
  on(t.grid, (e) => seen.push([e.target.name, e.currentTarget.name]), false);
  on(t.grid, () => seen.push('keydown'), false, 'keydown');
  dispatch(t.text, 'click');
  assert.deepEqual(seen, [['text', 'grid']], 'target là nơi bấm, currentTarget là node giữ listener, listener loại khác không chạy');
});

test('stopPropagation cắt node sau, không cắt listener cùng node', () => {
  const log = [];
  const t = tree(log);
  t.cell.listeners.unshift({ type: 'click', capture: false, fn: (e) => e.stopPropagation() });
  dispatch(t.cell, 'click');
  assert.deepEqual(log.filter((s) => s.endsWith('bubble')), ['cell:bubble'], 'listener thứ hai trên cell vẫn chạy, grid và page thì không');
});

test('đường đi được chốt trước', () => {
  const log = [];
  const t = tree(log);
  on(t.cell, () => (t.cell.parent = null), false);
  dispatch(t.cell, 'click');
  assert.ok(log.includes('page:bubble'), 'gỡ cell khỏi cây giữa chừng không được làm sự kiện dừng: tính đường đi trước khi chạy listener');
});

test('delegation: con lồng sâu, ô thêm sau, khe trống, ngoài container', () => {
  const t = tree([]);
  const picked = [];
  on(t.grid, delegate(t.grid, 'slot', (v, n) => picked.push([v, n.name])), false);
  dispatch(t.text, 'click');
  assert.deepEqual(picked, [['19:00', 'cell']], 'bấm vào chữ trong ô vẫn phải ra ô đó');
  const late = node('late', t.grid, { slot: '20:00' });
  dispatch(late, 'click');
  assert.deepEqual(picked.at(-1), ['20:00', 'late'], 'ô thêm sau phải chạy mà không gắn thêm listener');
  dispatch(t.grid, 'click');
  t.page.data.slot = 'ngoài';
  dispatch(t.grid, 'click');
  assert.equal(picked.length, 2, 'bấm khe trống không được lấy data của node nằm ngoài container');
});
