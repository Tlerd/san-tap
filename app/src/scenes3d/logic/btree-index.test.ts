import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { PAGES, ROWS, init, matches, range, reads, rowAt, sortedKeys, step, tableOrder, writesPerInsert } from './btree-index.ts';

const count = (q: Parameters<typeof matches>[0]) => Array.from({ length: ROWS }, (_, i) => i).filter((i) => matches(q, i)).length;

describe('btree index', () => {
  it('mỗi cặp sân và giờ có đúng một đơn', () => {
    assert.equal(new Set(tableOrder()).size, ROWS);
    assert.equal(new Set(Array.from({ length: ROWS }, (_, i) => `${rowAt(i).court}-${rowAt(i).hour}`)).size, ROWS);
    assert.deepEqual([count('id'), count('court'), count('courtTime'), count('time')], [1, 16, 2, 4]);
  });
  it('quét cả bảng đọc mọi trang, index ghép đọc ít khi điều kiện hẹp', () => {
    assert.equal(reads(init({ plan: 'scan' })).length, PAGES);
    assert.ok(reads(init({ query: 'courtTime' })).length <= 6);
    assert.equal(reads(init({ query: 'id' })).length, 4);
  });
  it('lấy một phần tư bảng qua index đắt hơn quét', () => {
    assert.ok(reads(init({ query: 'court' })).length > PAGES);
    assert.ok(reads(init({ query: 'court', cover: true })).length < 6);
  });
  it('thứ tự cột quyết định index có dùng được không', () => {
    assert.equal(range('court', 'time'), null);
    assert.equal(range('time', 'court'), null);
    const wide = range('time', 'courtTime')!;
    const narrow = range('court', 'courtTime')!;
    assert.ok(wide.to - wide.from > narrow.to - narrow.from);
    assert.equal(reads(init({ query: 'time', index: 'court' })).length, PAGES);
    const keys = sortedKeys('court').map((s) => rowAt(s).court);
    assert.deepEqual(keys, [...keys].sort());
  });
  it('lưu theo cột chỉ đọc cột tiền', () => {
    assert.equal(reads(init({ query: 'report' })).length, PAGES);
    assert.equal(reads(init({ query: 'report', columns: true })).length, 4);
  });
  it('bước đi hết thì quay lại, thêm index thì ghi thêm', () => {
    let s = init({ query: 'id' });
    for (let i = 0; i < 4; i++) s = step(s);
    assert.equal(s.pos, 4);
    assert.equal(step(s).pos, 0);
    assert.equal(writesPerInsert(3), 4);
  });
});
