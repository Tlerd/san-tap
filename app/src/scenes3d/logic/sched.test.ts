import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { cancel, count, initSched, JOBS, lost, settled, step, type Sched } from './sched.ts';

const finish = (s: Sched): Sched => {
  for (let i = 0; i < 200 && !settled(s); i++) s = step(s);
  return s;
};

describe('lịch goroutine', () => {
  it('nhả thread khi chờ thì xong sớm hơn nhiều so với thread đứng chờ', () => {
    const go = finish(initSched({ cores: 1, mode: 'go' }));
    const block = finish(initSched({ cores: 1, mode: 'block' }));
    assert.equal(count(go, 'done'), JOBS);
    assert.equal(block.tick, JOBS * 5);
    assert.ok(go.tick < block.tick / 2, `${go.tick} so với ${block.tick}`);
  });
  it('không khóa trên nhiều nhân thì mất lượt đếm, có khóa thì đủ', () => {
    assert.ok(lost(finish(initSched({ cores: 4, mutex: false }))) > 0);
    assert.equal(lost(finish(initSched({ cores: 4, mutex: true }))), 0);
  });
  it('mỗi nhịp không có hai goroutine chung một nhân', () => {
    let s = initSched({ cores: 4 });
    while (!settled(s)) {
      s = step(s);
      const used = s.gs.flatMap((g) => (g.core === null ? [] : [g.core]));
      assert.equal(new Set(used).size, used.length);
      assert.ok(used.every((c) => c < 4));
    }
  });
  it('hủy context thì mọi việc chưa xong dừng lại', () => {
    const s = cancel(step(step(initSched())));
    assert.ok(settled(s));
    assert.equal(count(s, 'cancel'), JOBS - count(s, 'done'));
  });
});
