import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CONCURRENT, DEADLOCK, DEPENDENCY, SCENARIOS, run, type Level } from './isolation-levels.logic.ts';

const [non, lost, skew, dead] = SCENARIOS;

test('nonrepeatable read chỉ ở Read Committed', () => {
  assert.deepEqual(run(non, 'rc').reads.A, [5, 4]);
  assert.deepEqual(run(non, 'rr').reads.A, [5, 5]);
  assert.deepEqual(run(non, 'ser').reads.A, [5, 5]);
  assert.equal(run(non, 'ser').status.A, 'committed');
});
test('lost update: RC mất, RR và SER hủy B', () => {
  assert.equal(run(lost, 'rc').data.slots, 4);
  assert.equal(run(lost, 'rc').status.B, 'committed');
  for (const l of ['rr', 'ser'] as Level[]) assert.equal(run(lost, l).error.B, CONCURRENT);
});
test('write skew chỉ Serializable chặn được', () => {
  for (const l of ['rc', 'rr'] as Level[]) assert.deepEqual(run(skew, l).data, { lan: 0, minh: 0 });
  const o = run(skew, 'ser');
  assert.equal(o.error.B, DEPENDENCY);
  assert.deepEqual(o.data, { lan: 0, minh: 1 });
});
test('deadlock ở mọi mức, A chạy tiếp', () => {
  for (const l of ['rc', 'rr', 'ser'] as Level[]) {
    const o = run(dead, l);
    assert.equal(o.error.B, DEADLOCK);
    assert.equal(o.status.A, 'committed');
    assert.deepEqual(o.data, { court1: 110, court2: 110 });
  }
});
