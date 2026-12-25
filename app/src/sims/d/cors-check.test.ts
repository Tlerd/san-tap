import assert from 'node:assert/strict';
import { test } from 'node:test';
import { evaluate, type Req } from './cors-check.logic.ts';

const base: Req = { page: 'site', method: 'GET', header: 'none', credentials: false, allowOrigin: 'none', allowCredentials: false, allowMethod: false, allowHeader: false, sameSite: 'lax' };
const run = (p: Partial<Req>) => evaluate({ ...base, ...p });
test('simple request reaches the server even when unreadable', () => {
  const r = run({ page: 'evil', method: 'POST', header: 'form' });
  assert.deepEqual([r.preflight, r.sent, r.readable], [false, true, false]);
});
test('same origin needs nothing', () => {
  const r = run({ page: 'same', method: 'DELETE', header: 'auth' });
  assert.deepEqual([r.preflight, r.sent, r.readable, r.cookie], [false, true, true, true]);
});
test('preflight triggers and failure stops the request', () => {
  assert.equal(run({ header: 'json', method: 'POST' }).preflight, true);
  assert.equal(run({ header: 'auth' }).preflight, true);
  assert.equal(run({ method: 'PUT' }).preflight, true);
  assert.equal(run({ method: 'PUT', allowOrigin: 'app' }).sent, false);
  assert.equal(run({ method: 'PUT', allowOrigin: 'app', allowMethod: true }).sent, true);
  assert.equal(run({ header: 'auth', allowOrigin: 'star' }).sent, false);
});
test('wildcard is refused with credentials', () => {
  assert.equal(run({ allowOrigin: 'star' }).readable, true);
  assert.equal(run({ allowOrigin: 'star', credentials: true, allowCredentials: true }).readable, false);
  assert.equal(run({ allowOrigin: 'app', credentials: true }).readable, false);
  assert.equal(run({ allowOrigin: 'app', credentials: true, allowCredentials: true }).readable, true);
  assert.equal(run({ page: 'evil', allowOrigin: 'app' }).readable, false);
});
test('cookie depends on credentials and SameSite', () => {
  assert.equal(run({}).cookie, false);
  assert.equal(run({ credentials: true }).cookie, true);
  assert.equal(run({ page: 'evil', credentials: true }).cookie, false);
  assert.equal(run({ page: 'evil', credentials: true, sameSite: 'none' }).cookie, true);
});
