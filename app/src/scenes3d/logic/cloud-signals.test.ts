import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { zoneSignals } from './cloud-signals.ts';

describe('cloud signals', () => {
  it('rải 3 zone: tắt một zone thì request chỉ tới hai zone kia', () => {
    const s = zoneSignals(3, 1);
    assert.deepEqual(s.traffic, ['ok', 'off', 'ok']);
    assert.deepEqual(s.power, [true, false, true]);
    assert.deepEqual(s.links, [false, false, true]);
  });
  it('chỉ zone A: A tắt thì request lỗi', () => {
    assert.deepEqual(zoneSignals(1, 0).traffic, ['lost', 'off', 'off']);
    assert.deepEqual(zoneSignals(1, 2).traffic, ['ok', 'off', 'off']);
  });
});
