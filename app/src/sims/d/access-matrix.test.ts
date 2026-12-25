import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ACTIONS, OBJECTS, USERS, allCells, check, coverage } from './access-matrix.logic.ts';

test('role only lets a customer read another booking (IDOR)', () => {
  const v = check('an', 'b2', 'view');
  assert.equal(v.rbac, true);
  assert.equal(v.owner, false);
  assert.equal(v.abac, false);
});
test('owner of venue A cannot refund at venue B', () => {
  assert.equal(check('binh', 'b2', 'refund').owner, false);
  assert.equal(check('binh', 'b1', 'refund').abac, true);
});
test('attribute rule: a played booking cannot be cancelled', () => {
  const v = check('an', 'b3', 'cancel');
  assert.equal(v.owner, true);
  assert.equal(v.abac, false);
});
test('matrix size and coverage', () => {
  assert.equal(allCells().length, USERS.length * OBJECTS.length * ACTIONS.length);
  assert.deepEqual(coverage([]), { done: 0, total: 45, denied: 0, catchesRbac: false, catchesOwner: false });
  const c = coverage(['an|b2|view']);
  assert.equal(c.catchesRbac, true);
  assert.equal(c.catchesOwner, false);
  assert.equal(coverage(['an|b3|cancel']).catchesOwner, true);
  assert.equal(coverage(['an|b1|view', 'an|b1|view']).done, 1);
});
