import assert from 'node:assert/strict';
import { test } from 'node:test';
import { run, type Opts } from './llm-agent-loop.logic.ts';

const o: Opts = { limit: true, approval: false, leastPrivilege: false, injection: false, broken: false };
test('normal run refunds one booking and stops', () => {
  const r = run(o, []);
  assert.deepEqual([r.status, r.refunded], ['done', 1]);
});
test('approval pauses a side effect until a person answers', () => {
  const a = { ...o, approval: true };
  assert.equal(run(a, []).status, 'waiting');
  assert.equal(run(a, []).refunded, 0);
  assert.equal(run(a, [true]).refunded, 1);
  assert.equal(run(a, [false]).refunded, 0);
});
test('an injected instruction is stopped by least privilege or by rejecting it', () => {
  assert.equal(run({ ...o, injection: true }, []).refunded, 40);
  assert.equal(run({ ...o, injection: true, leastPrivilege: true }, []).refunded, 1);
  assert.equal(run({ ...o, injection: true, approval: true }, [false]).refunded, 0);
  assert.equal(run({ ...o, injection: true, approval: true }, [false, true]).refunded, 1);
});
test('step limit stops a loop; tokens grow faster than steps', () => {
  const limited = run({ ...o, broken: true }, []);
  const free = run({ ...o, broken: true, limit: false }, []);
  assert.deepEqual([limited.status, limited.calls], ['limit', 6]);
  assert.equal(free.calls, 20);
  assert.ok(free.input > limited.input * 5);
});
