import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { apply, broken, initDisk, onDisk, stale, type Disk, type Op } from './disk.ts';

const run = (...ops: Op[]): Disk => ops.reduce((s, op) => apply(s, op), initDisk());

describe('đường đi xuống đĩa', () => {
  it('write mà chưa fsync thì mất điện là mất, process chết thì còn', () => {
    assert.equal(run('create', 'write', 'kill').cache.length, 1);
    const off = run('create', 'write', 'power');
    assert.equal(off.cache.length + onDisk(off).length, 0);
    assert.equal(onDisk(run('create', 'write', 'fsync', 'power')).length, 1);
  });
  it('sửa rồi fsync ghi trang mới, trang cũ thành rác, dọn thì hết rác', () => {
    const s = run('create', 'write', 'fsync', 'update', 'fsync');
    assert.deepEqual(onDisk(s), [{ id: 1, ver: 2 }]);
    assert.equal(stale(s), 1);
    assert.equal(stale(apply(s, 'gc')), 0);
    assert.deepEqual(onDisk(apply(s, 'gc')), [{ id: 1, ver: 2 }]);
  });
  it('sửa nhiều lần thì SSD tự dọn và không mất đơn', () => {
    let s = run('create', 'write', 'fsync', 'create', 'write', 'fsync');
    for (let i = 0; i < 40; i++) s = apply(apply(s, 'update'), 'fsync');
    assert.ok(s.erases > 0);
    assert.equal(onDisk(s).length, 2);
  });
  it('DELETE nhầm xóa cả replica, chỉ backup cứu được, và mất phần sau backup', () => {
    const s = run('create', 'write', 'fsync', 'backup', 'create', 'write', 'fsync', 'delete');
    assert.equal(s.replica.length, 0);
    assert.equal(broken(s), 2);
    const back = apply(s, 'restore');
    assert.equal(onDisk(back).length, 1);
    assert.equal(broken(back), 1);
  });
});
