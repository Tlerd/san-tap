import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SAMPLES, simulate } from './lru-eviction.logic.ts';

test('quét một lượt đẩy key nóng khỏi LRU, LFU giữ lại', () => {
  const seq = [...SAMPLES.scan.seq];
  assert.ok(simulate('lfu', 3, seq).hits > simulate('lru', 3, seq).hits);
});
test('LFU không suy giảm giữ mãi key từng nóng', () => {
  const seq = [...SAMPLES.old.seq];
  assert.ok(simulate('lru', 3, seq).hits > simulate('lfu', 3, seq).hits);
  assert.ok(simulate('lfu', 3, seq).steps.at(-1)!.cache.some((e) => e.key === 'A'));
});
test('LRU quét vòng lớn hơn cache thì không trúng lần nào', () => {
  assert.equal(simulate('lru', 3, [...SAMPLES.loop.seq]).hits, 0);
});
test('TTL: key hết hạn bị bỏ, khi đầy thì bỏ key sắp hết hạn', () => {
  assert.equal(simulate('ttl', 3, 'ABCD'.split('')).steps[3].evicted, 'A');
  assert.equal(simulate('ttl', 5, 'ABBBBBBA'.split('')).steps[7].hit, false);
});
