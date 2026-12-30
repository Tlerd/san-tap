import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { boardFlowProfile, buildPolyline, chainSegments, parseFlowName, partIdFromName, samplePolyline } from './flow.ts';

describe('flow polyline math', () => {
  it('ghép các đoạn LINES thành một đường liền mạch theo đúng thứ tự', () => {
    const pts = chainSegments([
      [{ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }],
      [{ x: 1, y: 0, z: 0 }, { x: 2, y: 0, z: 1 }],
      [{ x: 2, y: 0, z: 1 }, { x: 3, y: 0, z: 1 }],
    ]);
    assert.equal(pts.length, 4);
    assert.deepEqual(pts[0], { x: 0, y: 0, z: 0 });
    assert.deepEqual(pts[3], { x: 3, y: 0, z: 1 });
  });

  it('ghép đúng cả khi các đoạn bị xáo trộn thứ tự', () => {
    const pts = chainSegments([
      [{ x: 1, y: 0, z: 0 }, { x: 2, y: 0, z: 0 }],
      [{ x: 3, y: 0, z: 0 }, { x: 2, y: 0, z: 0 }],
      [{ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }],
    ]);
    assert.deepEqual(pts.map((p) => p.x), [0, 1, 2, 3]);
  });

  it('lấy mẫu vị trí và hướng theo độ dài cung', () => {
    const line = buildPolyline([
      { x: 0, y: 0, z: 0 },
      { x: 2, y: 0, z: 0 },
      { x: 2, y: 0, z: 2 },
    ]);
    assert.equal(line.total, 4);
    const mid = samplePolyline(line, 0.5);
    assert.ok(Math.abs(mid.pos.x - 2) < 1e-6 && Math.abs(mid.pos.z) < 1e-6);
    const q1 = samplePolyline(line, 0.25);
    assert.ok(Math.abs(q1.pos.x - 1) < 1e-6 && Math.abs(q1.dir.x - 1) < 1e-6);
    const q3 = samplePolyline(line, 0.75);
    assert.ok(Math.abs(q3.pos.z - 1) < 1e-6 && Math.abs(q3.dir.z - 1) < 1e-6);
  });

  it('tách đúng tên part và tên flow từ node glTF', () => {
    assert.equal(partIdFromName('part:cpu'), 'cpu');
    assert.equal(partIdFromName('part:core.002'), 'core');
    assert.equal(partIdFromName('node:lid'), null);
    assert.deepEqual(parseFlowName('flow:mem:3'), { channel: 'mem', index: 3 });
    assert.deepEqual(parseFlowName('flow:pcie-gpu:0'), { channel: 'pcie-gpu', index: 0 });
    assert.equal(parseFlowName('trace:mem:0'), null);
  });

  it('cường độ dòng tín hiệu đổi theo loại việc và số nhân', () => {
    const off = boardFlowProfile(false, 'cpu', 4);
    assert.equal(off.mem.on, false);
    assert.equal(off['pcie-gpu'].on, false);

    const cpu1 = boardFlowProfile(true, 'cpu', 1);
    const cpu4 = boardFlowProfile(true, 'cpu', 4);
    assert.ok(cpu1.mem.speed > cpu1.net.speed && cpu1.power.speed > cpu1['pcie-ssd'].speed);
    assert.ok(cpu4.mem.lanes > cpu1.mem.lanes);

    const io2 = boardFlowProfile(true, 'io', 2);
    assert.ok(io2.net.speed > io2.mem.speed && io2['pcie-ssd'].speed > io2.mem.speed);
    assert.equal(io2.mem.lanes, 4);
  });
});
