import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { liveSegments } from './pipeline.ts';

describe('ống dựng trang', () => {
  const lit = (c: Parameters<typeof liveSegments>[0]) => liveSegments(c).flatMap((on, i) => (on ? [i] : []));

  it('chưa đổi gì thì cả ống chạy', () => assert.deepEqual(lit('none'), [0, 1, 2, 3, 4, 5]));
  it('chạy từ đoạn vào tầng đầu tiên phải làm lại, liền tới màn hình', () => {
    assert.deepEqual(lit('text'), [0, 1, 2, 3, 4, 5]);
    assert.deepEqual(lit('width'), [2, 3, 4, 5]);
    assert.deepEqual(lit('color'), [3, 4, 5]);
    assert.deepEqual(lit('transform'), [4, 5]);
  });
});
