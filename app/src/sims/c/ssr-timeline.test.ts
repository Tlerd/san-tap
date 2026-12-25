import assert from 'node:assert/strict';
import { test } from 'node:test';
import { timeline } from './ssr-timeline.logic.ts';

const p = { rtt: 100, download: 300, exec: 200, query: 400 };
test('các mốc', () => {
  const [spa, ssr, ssg, stream] = timeline(p);
  assert.deepEqual([spa.first, spa.main, spa.interactive], [700, 1200, 1200]);
  assert.deepEqual([ssr.first, ssr.main, ssr.interactive], [500, 500, 1100]);
  assert.deepEqual([ssg.first, ssg.main, ssg.interactive], [100, 100, 700]);
  assert.deepEqual([stream.first, stream.main, stream.interactive], [100, 500, 700]);
});
test('query chậm: SSR trắng màn hình lâu, streaming thì không', () => {
  const [, ssr, , stream] = timeline({ ...p, query: 2000 });
  assert.equal(ssr.first, 2100);
  assert.equal(stream.first, 100);
});
