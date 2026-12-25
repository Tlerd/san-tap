import assert from 'node:assert/strict';
import { test } from 'node:test';
import { codeFlow, refresh, session, steal } from './oauth-flow.logic.ts';

const safe = { state: true, pkce: true, exact: true };
const end = (a: Parameters<typeof codeFlow>[0], o = safe) => codeFlow(a, o).outcome;
test('normal login works with and without protections', () => {
  assert.equal(end('none'), 'ok');
  assert.equal(end('none', { state: false, pkce: false, exact: false }), 'ok');
});
test('leaked code is stopped by PKCE only', () => {
  assert.equal(end('leak'), 'blocked');
  assert.equal(end('leak', { ...safe, pkce: false }), 'takeover');
});
test('crafted redirect_uri is stopped by exact matching, not by PKCE', () => {
  assert.equal(end('redirect'), 'blocked');
  assert.equal(end('redirect', { ...safe, exact: false }), 'leaked');
});
test('CSRF needs both state and PKCE to be missing (RFC 9700 2.1)', () => {
  assert.equal(end('csrf'), 'blocked');
  assert.equal(end('csrf', { ...safe, state: false }), 'blocked');
  assert.equal(end('csrf', { ...safe, pkce: false }), 'blocked');
  assert.equal(end('csrf', { ...safe, state: false, pkce: false }), 'wrong-account');
});
const on = { rotate: true, detect: true };
test('reuse of a rotated token revokes the family', () => {
  let s = steal(session());
  s = refresh(s, 'thief', on);
  assert.equal(s.ok, true);
  s = refresh(s, 'app', on);
  assert.equal(s.revoked, true);
  assert.equal(refresh(s, 'thief', on).ok, false);
});
test('rotation without detection lets the first user keep the session', () => {
  const o = { rotate: true, detect: false };
  let s = refresh(steal(session()), 'thief', o);
  s = refresh(s, 'app', o);
  assert.equal(s.ok, false);
  assert.equal(refresh(s, 'thief', o).ok, true);
});
test('no rotation: both keep working', () => {
  const o = { rotate: false, detect: true };
  let s = refresh(steal(session()), 'thief', o);
  s = refresh(s, 'app', o);
  assert.equal(s.ok, true);
  assert.equal(refresh(s, 'thief', o).ok, true);
});
