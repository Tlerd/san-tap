import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { MODE_LIST, MODES, frameOf, initial } from './object-blocks.ts';

describe('object blocks', () => {
  it('mọi ý, mọi lựa chọn đều cho khung hợp lệ: dây có tín hiệu phải là dây đã nối', () => {
    for (const mode of MODE_LIST)
      for (let pick = 0; pick < MODES[mode].picks.length; pick++)
        for (const on of [false, true]) {
          const f = frameOf({ mode, pick, on });
          assert.ok(f.text.length > 10, `${mode} ${pick}`);
          for (const w of f.wires) assert.ok(f.cables.includes(w), `${mode} ${pick} ${on}: ${w}`);
          for (const i of f.lift ?? []) assert.ok(f.blocks[`mod${i}` as 'mod0'] !== undefined, `${mode} ${pick} ${on}: mod${i}`);
        }
  });
  it('gán thẳng Status chỉ làm hỏng khi field công khai', () => {
    assert.equal(frameOf({ mode: 'encapsulation', pick: 2, on: false }).tone, 'red');
    assert.equal(frameOf({ mode: 'encapsulation', pick: 2, on: true }).tone, 'court');
  });
  it('đã CONFIRMED thì chỉ còn hủy được', () => {
    const ok = [0, 1, 2].map((pick) => frameOf({ mode: 'state', pick, on: true }).tone === 'court');
    assert.deepEqual(ok, [false, true, false]);
  });
  it('props mở đúng ý, props lạ rơi về mặc định', () => {
    assert.deepEqual(initial({ mode: 'adapter' }), { mode: 'adapter', pick: 0, on: true });
    assert.equal(initial({ mode: 'xyz', pick: 99 }).mode, 'encapsulation');
  });
});
