import assert from 'node:assert/strict';
import { test } from 'node:test';
import { POOL, create, held, listHealth, step, type Input, type State } from './circuit-breaker.logic.ts';

const ok: Input = { errorRate: 0, latencyMs: 200, threshold: 0.5, openMs: 5000, breaker: true, bulkhead: false };
const run = (s: State, i: Input, ticks: number) => {
  for (let k = 0; k < ticks; k++) s = step(s, i);
  return s;
};

test('healthy dependency stays closed', () => {
  const s = run(create(), ok, 100);
  assert.equal(s.phase, 'closed');
  assert.equal(s.list.noThread, 0);
});
test('slow dependency without breaker takes every thread and starves the other endpoint', () => {
  const s = run(create(), { ...ok, latencyMs: 5000, breaker: false }, 100);
  assert.ok(held(s) >= POOL - 1);
  assert.ok(listHealth(s) < 0.5);
});
test('bulkhead keeps the other endpoint alive', () => {
  const s = run(create(), { ...ok, latencyMs: 5000, breaker: false, bulkhead: true }, 100);
  assert.equal(s.list.noThread, 0);
});
test('errors open the breaker, calls then fail fast', () => {
  const s = run(create(), { ...ok, errorRate: 1, openMs: 60000 }, 50);
  assert.equal(s.phase, 'open');
  assert.ok(s.pay.fast > 50);
  assert.equal(held(s, 'pay'), 0);
});
test('half-open closes again when the dependency is healthy', () => {
  let s = run(create(), { ...ok, errorRate: 1 }, 10);
  assert.equal(s.phase, 'open');
  s = run(s, ok, 100);
  assert.equal(s.phase, 'closed');
});
test('half-open opens again when the probe fails', () => {
  let s = run(create(), { ...ok, errorRate: 1, openMs: 1000 }, 10);
  const phases = new Set<string>();
  for (let k = 0; k < 40; k++) phases.add((s = step(s, { ...ok, errorRate: 1, openMs: 1000 })).phase);
  assert.ok(phases.has('half-open') && phases.has('open') && !phases.has('closed'));
});
test('slow calls past the timeout open the breaker', () => assert.equal(run(create(), { ...ok, latencyMs: 9000, openMs: 60000 }, 80).phase, 'open'));
