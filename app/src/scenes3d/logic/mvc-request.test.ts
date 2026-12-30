import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CASES, LEVELS, MODES, hops, initial, settled, stations, step, type State } from './mvc-request.ts';

const all = (): State[] => MODES.flatMap(({ value: mode }) => CASES[mode].flatMap((_, pick) => LEVELS.map((_, level) => ({ mode, pick, level, i: 0 }))));
const run = (s: State) => {
  while (!settled(s)) s = step(s);
  return hops(s)[s.i];
};

describe('mvc request', () => {
  it('request chỉ ghé trạm đang có mặt', () => {
    for (const s of all()) for (const h of hops(s)) assert.ok(stations(s)[h.at], `${s.mode} ${s.pick} ${s.level}: ${h.at}`);
  });
  it('mã status đúng tình huống', () => {
    assert.deepEqual(CASES.http.map((_, pick) => run({ ...initial({ mode: 'http' }), pick }).code), [201, 401, 400, 404, 409]);
    assert.deepEqual(CASES.layers.map((_, pick) => run({ ...initial({ mode: 'layers' }), pick }).code), [200, 404, 500]);
  });
  it('giờ sai bị Model từ chối trước khi tới database', () => {
    assert.ok(!hops({ mode: 'mvc', pick: 2, level: 0 }).some((h) => h.at === 'database'));
  });
  it('unit bắt lỗi luật, tích hợp bắt lỗi SQL, end-to-end bắt route sai', () => {
    const red = (level: number) => [0, 1, 2].map((pick) => run({ mode: 'test', pick, level, i: 0 }).tone === 'red');
    assert.deepEqual(red(0), [true, false, false]);
    assert.deepEqual(red(1), [false, true, false]);
    assert.deepEqual(red(2), [true, true, true]);
  });
});
