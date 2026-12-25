import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SNIPPETS, answer, run } from './event-loop.logic.ts';

test('thứ tự in giống runtime thật', () => {
  assert.deepEqual(SNIPPETS.map(answer), [['A', 'D', 'C', 'B'], ['0', '1', '2', '4', '3'], ['m1', 'm2', 'task'], ['xong', 'click']]);
});
test('click phải chờ task dài xong', () => {
  const frames = run(SNIPPETS[3]);
  const waiting = frames.find((f) => f.task.includes('onclick'))!;
  assert.ok(waiting.stack.length > 0);
  assert.ok(!waiting.out.includes('click'));
});
