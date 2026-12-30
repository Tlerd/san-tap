import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { cacheBusProfile, towerHopProfiles } from './memory-flow.ts';
import { initRun, readNext } from './memory.ts';

describe('memory-flow', () => {
  it('thanh ghi không cần bật chặng bus đi xuống, RAM bật đúng 4 chặng', () => {
    const reg = towerHopProfiles('register', true);
    assert.equal(reg.length, 7);
    assert.ok(reg.every((h) => !h.on));

    const ram = towerHopProfiles('ram', true);
    assert.deepEqual(
      ram.map((h) => h.on),
      [true, true, true, true, false, false, false],
    );
    // Tốc độ xung giảm dần khi đi xuống tầng thấp hơn.
    for (let i = 1; i < ram.length; i++) assert.ok(ram[i].speed < ram[i - 1].speed);
  });

  it('tắt dòng chảy thì mọi chặng đều tắt', () => {
    const wan = towerHopProfiles('wan', false);
    assert.ok(wan.every((h) => !h.on));
  });

  it('trượt cache bật bus RAM -> Cache màu đỏ, trúng cache thì bus nghỉ', () => {
    const r0 = initRun(false);
    assert.equal(cacheBusProfile(r0).active, false);

    const r1 = readNext(r0); // phần tử 0: trượt
    const p1 = cacheBusProfile(r1);
    assert.equal(p1.active, true);
    assert.equal(p1.color, 'red');

    const r2 = readNext(r1); // phần tử 1 cùng dòng: trúng
    const p2 = cacheBusProfile(r2);
    assert.equal(p2.active, false);
    assert.equal(p2.color, 'court');
  });
});
