import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildIndex, fold, search, tokens } from './inverted-index.logic.ts';

const ids = (q: string, folded: boolean, all = true) => search(q, folded, all).hits.map((h) => h.id).sort();

test('tách từ và bỏ dấu', () => {
  assert.deepEqual(tokens('Sân Đá, 5!', true), ['san', 'da', '5']);
  assert.equal(fold('Thủ Đức'), 'Thu Duc');
  assert.equal(tokens('Sa\u0302n', false)[0], 'sân');
});
test('posting list giao nhau', () => {
  assert.deepEqual(ids('cầu lông', false), [1, 3]);
  assert.deepEqual(ids('cau long', false), [5]);
  assert.deepEqual(ids('cau long', true), [1, 3, 5]);
  assert.deepEqual(ids('cầu lông thủ đức', true), [3]);
  assert.deepEqual(ids('cầu lông thủ đức', true, false), [1, 2, 3, 5]);
  assert.deepEqual(ids('tennis', true), []);
});
test('bỏ dấu làm trộn từ khác nghĩa, từ hiếm nặng điểm hơn', () => {
  assert.equal(buildIndex(true).get('cau')!.find((p) => p.doc === 5)!.tf, 2);
  const r = search('sân pickleball', false, false);
  assert.equal(r.hits[0].id, 4);
});
