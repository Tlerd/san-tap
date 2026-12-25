import { test } from 'node:test';
import assert from 'node:assert/strict';
import { search } from './search.mjs';

const names = ['Sân Đống Đa', 'Sân Cầu Giấy', 'CLB Cầu lông Hoà Bình'];
const only = (query) => search(names, query).map((r) => r.name);

test('gõ không dấu vẫn tìm thấy', () => {
  assert.deepEqual(only('cau giay'), ['Sân Cầu Giấy']);
  assert.deepEqual(search(['Sân Cầu Giấy'], 'cau')[0].ranges, [[4, 7]]);
});

test('chữ đ khớp d', () => {
  assert.deepEqual(only('dong da'), ['Sân Đống Đa'], 'NFD không tách đ, phải đổi riêng');
});

test('các từ đảo thứ tự vẫn khớp và phải đủ mọi từ', () => {
  assert.deepEqual(only('hoa cau'), ['CLB Cầu lông Hoà Bình']);
  assert.deepEqual(only('cau xyz'), []);
  assert.deepEqual(only('   '), [], 'query rỗng không trả gì');
});

test('tên lưu dạng tách dấu vẫn tô đúng chỗ', () => {
  const [result] = search(['Sân Cầu Giấy'.normalize('NFD')], 'giay');
  assert.equal(result.name, 'Sân Cầu Giấy', 'name phải ở dạng NFC');
  assert.deepEqual(result.ranges, [[8, 12]], 'vị trí phải tính trên chuỗi NFC');
  assert.equal(result.name.slice(8, 12), 'Giấy');
});

test('đoạn chồng nhau được gộp và sắp theo vị trí', () => {
  assert.deepEqual(search(['Sân Cầu Giấy'], 'au ca giay san')[0].ranges, [[0, 3], [4, 7], [8, 12]]);
});

test('sắp theo thứ tự tiếng Việt', () => {
  assert.deepEqual(only('san'), ['Sân Cầu Giấy', 'Sân Đống Đa'], 'C đứng trước Đ');
  assert.deepEqual(search(['Ê', 'Z', 'E'], 'e').map((r) => r.name), ['E', 'Ê']);
});
