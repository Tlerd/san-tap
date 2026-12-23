import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PRICE, START, run, vnd, type Config } from './idempotency-key.logic.ts';

const base: Config = { scenario: 'retry', failure: 'none', useKey: false, fingerprint: true };

test('without key: retry after a charge charges twice', () => {
  for (const failure of ['after-charge', 'response-lost'] as const) assert.equal(run({ ...base, failure }).charges, 2);
  assert.equal(run({ ...base, failure: 'before-charge' }).charges, 1);
});
test('with key: always exactly one charge', () => {
  for (const failure of ['none', 'before-charge', 'after-charge', 'response-lost'] as const) {
    const res = run({ ...base, failure, useKey: true });
    assert.equal(res.charges, 1, failure);
    assert.equal(res.balance, START - PRICE);
  }
});
test('concurrent requests', () => {
  assert.equal(run({ ...base, scenario: 'concurrent' }).charges, 2);
  assert.equal(run({ ...base, scenario: 'concurrent', useKey: true }).charges, 1);
});
test('same key, different body', () => {
  const rejected = run({ ...base, scenario: 'diff-body', useKey: true });
  assert.ok(rejected.events.some((e) => e.text.includes('422')));
  assert.equal(rejected.charges, 1);
  assert.ok(run({ ...base, scenario: 'diff-body', useKey: true, fingerprint: false }).events.some((e) => e.bad));
  assert.equal(run({ ...base, scenario: 'diff-body' }).charges, 2);
});
test('money format', () => assert.equal(vnd(1500000), '1.500.000đ'));
