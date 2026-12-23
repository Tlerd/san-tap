import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CRASHES, run } from './outbox-crash.logic.ts';

test('dual write loses or invents a notification', () => {
  assert.equal(run({ strategy: 'db-first', crash: 'between', dedupe: true }).outcome, 'lost');
  assert.equal(run({ strategy: 'send-first', crash: 'between', dedupe: true }).outcome, 'phantom');
});
test('outbox never loses and never invents', () => {
  for (const crash of CRASHES.outbox) for (const dedupe of [true, false]) {
    const o = run({ strategy: 'outbox', crash, dedupe }).outcome;
    assert.ok(o === 'correct' || o === 'duplicate', crash + ' ' + o);
  }
});
test('outbox is at-least-once: dedupe removes the duplicate', () => {
  for (const crash of ['after-publish', 'ack-lost'] as const) {
    assert.equal(run({ strategy: 'outbox', crash, dedupe: false }).outcome, 'duplicate');
    assert.equal(run({ strategy: 'outbox', crash, dedupe: true }).outcome, 'correct');
  }
});
test('crash before anything leaves nothing', () => {
  for (const strategy of ['db-first', 'send-first', 'outbox'] as const) assert.equal(run({ strategy, crash: 'before', dedupe: false }).outcome, 'correct');
});
