import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULTS, frames, settled, step, testResult, times, type Page } from './render-pipeline.ts';

const end = (o: Partial<typeof DEFAULTS>) => frames({ ...DEFAULTS, ...o }).at(-1)!;

test('SSR thấy sớm hơn CSR, bấm được sau hydrate', () => {
  const ssr = times({ ssr: true, jsKb: 200, dataMs: 400 });
  const csr = times({ ssr: false, jsKb: 200, dataMs: 400 });
  assert.ok(ssr.seen < csr.seen);
  assert.ok(ssr.usable > ssr.seen);
  assert.equal(csr.usable, csr.seen);
});
test('chờ cố định đỏ khi server chậm, chờ trạng thái thì xanh', () => {
  assert.equal(testResult({ waitState: false, replyMs: 700 }).pass, false);
  assert.deepEqual(testResult({ waitState: true, replyMs: 700 }), { pass: true, took: 700 });
  assert.equal(testResult({ waitState: false, replyMs: 120 }).took, 500);
});
test('key theo id giữ chữ đúng dòng', () => {
  assert.equal(end({ mode: 'react', keyById: false }).tone, 'red');
  assert.match(end({ mode: 'react', keyById: true }).screen[1].t, /An.*Sân đang sửa/);
});
test('số thế hệ bỏ response cũ', () => {
  assert.equal(frames({ ...DEFAULTS, mode: 'data' })[3].tone, 'red');
  assert.equal(frames({ ...DEFAULTS, mode: 'data', generation: true })[3].tone, 'court');
});
test('cache-first kẹt ở bản cũ, network-first thấy bản mới', () => {
  assert.equal(frames({ ...DEFAULTS, mode: 'offline' })[1].tone, 'red');
  assert.match(frames({ ...DEFAULTS, mode: 'offline', networkFirst: true })[1].screen[0].t, /v2/);
});
test('mọi chế độ chạy tới cuối, chữ màn hình đủ ngắn', () => {
  for (const mode of ['build', 'load', 'offline', 'react', 'data', 'a11y', 'test'] as const)
    for (const flag of [false, true]) {
      const o = { ...DEFAULTS, mode, ssr: flag, split: flag, changed: true, offline: flag, keyById: flag, button: flag, waitState: flag };
      let s: Page = { ...o, pos: 0 };
      for (let i = 0; i < 20; i++) s = step(s);
      assert.ok(settled(s));
      for (const fr of frames(o)) {
        assert.ok(fr.screen.length <= 5);
        for (const l of fr.screen) assert.ok(l.t.length <= 22, l.t);
      }
    }
});
