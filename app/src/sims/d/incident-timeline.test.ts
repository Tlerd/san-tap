import assert from 'node:assert/strict';
import { test } from 'node:test';
import { falseAlarms, run } from './incident-timeline.logic.ts';

test('a lower threshold detects sooner but pages more on a normal day', () => {
  assert.ok(run('deploy', 5, []).detect! < run('deploy', 25, []).detect!);
  assert.ok(falseAlarms(3) > falseAlarms(8));
  assert.equal(falseAlarms(15), 0);
});
test('the right action mitigates and then recovers', () => {
  const r = run('deploy', 10, ['logs', 'rollback']);
  assert.ok(r.mitigate! > r.detect!);
  assert.ok(r.recover! >= r.mitigate!);
  assert.ok(r.known);
  assert.ok(run('key', 10, ['block']).recover !== null);
});
test('the wrong action does not fix it, and blocking the partner key hurts', () => {
  assert.equal(run('key', 10, ['rollback']).mitigate, null);
  const wrong = run('deploy', 10, ['block', 'wait', 'wait']);
  assert.equal(wrong.mitigate, null);
  assert.ok(wrong.damage > run('deploy', 10, ['logs', 'wait', 'wait']).damage - 50);
  assert.ok(wrong.values.at(-1)! > run('deploy', 10, ['logs', 'wait', 'wait']).values.at(-1)!);
});
test('restart only helps for a moment', () => {
  const r = run('deploy', 10, ['restart', 'wait', 'wait', 'wait', 'wait', 'wait']);
  assert.equal(r.mitigate, null);
  assert.ok(r.values.at(-1)! > 20);
});
test('waiting costs damage', () => {
  assert.ok(run('deploy', 10, ['wait', 'wait', 'wait', 'rollback']).damage > run('deploy', 10, ['rollback']).damage);
});
