import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ROAD, segmentsTravelled, timeAt } from './defense-route.ts';

describe('đường vào của gói tin', () => {
  it('bị chặn ở trạm nào thì dừng trước trạm đó', () => {
    assert.equal(segmentsTravelled({ kind: 'stopped', at: 'edge' }), 1);
    assert.equal(segmentsTravelled({ kind: 'stopped', at: 'rights' }), ROAD.length);
  });
  it('lọt qua thì tới dữ liệu', () => assert.equal(segmentsTravelled({ kind: 'through' }), ROAD.length + 1));
  it('thời điểm đi qua một chỗ khớp đường cong tăng tốc', () => {
    const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
    for (const f of [0, 0.1, 0.4, 0.5, 0.8, 1]) assert.ok(Math.abs(ease(timeAt(f)) - f) < 1e-9, String(f));
  });
});
