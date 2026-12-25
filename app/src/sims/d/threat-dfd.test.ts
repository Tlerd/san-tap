import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ELEMENTS, THREATS, level, residual, threatsFor, total } from './threat-dfd.logic.ts';

test('STRIDE per element type', () => {
  const letters = (id: string) => threatsFor(id).map((t) => t.letter).join('');
  assert.equal(letters('browser'), 'SR');
  assert.equal(letters('api'), 'STRIDE');
  assert.equal(letters('db'), 'TRID');
  assert.equal(letters('f-pay'), 'TID');
});
test('every element has threats and every threat has a control', () => {
  for (const e of ELEMENTS) assert.ok(threatsFor(e.id).length > 0);
  for (const t of THREATS) assert.ok(t.controls.length > 0);
});
test('a matching control lowers risk, never below 1; others do nothing', () => {
  const t = THREATS.find((x) => x.element === 'api' && x.letter === 'E')!;
  assert.equal(residual(t, {}).score, t.likelihood * t.impact);
  assert.ok(residual(t, { authz: true }).score < residual(t, {}).score);
  assert.equal(residual(t, { tls: true }).score, residual(t, {}).score);
  for (const x of THREATS) assert.ok(residual(x, { tls: true, login: true, authz: true, sign: true, audit: true, limit: true, input: true, crypt: true, files: true, least: true }).score >= 1);
});
test('levels and total', () => {
  assert.equal(level(9), 'cao');
  assert.equal(level(4), 'vừa');
  assert.equal(level(2), 'thấp');
  assert.ok(total({ authz: true }).high < total({}).high);
});
