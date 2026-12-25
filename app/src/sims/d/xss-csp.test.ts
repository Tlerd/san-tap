import assert from 'node:assert/strict';
import { test } from 'node:test';
import { render } from './xss-csp.logic.ts';

const off = { encode: false, csp: false, httpOnly: false };
test('encoding turns everything into data', () => {
  for (const input of ['plain', 'bold', 'script', 'event', 'breakout'] as const)
    for (const context of ['text', 'attr', 'raw'] as const) assert.equal(render(input, context, { ...off, encode: true }).result, 'data');
});
test('what runs depends on the context', () => {
  assert.equal(render('script', 'text', off).result, 'ran');
  assert.equal(render('script', 'attr', off).result, 'data');
  assert.equal(render('script', 'raw', off).result, 'inert');
  assert.equal(render('event', 'raw', off).result, 'ran');
  assert.equal(render('breakout', 'attr', off).result, 'ran');
  assert.equal(render('breakout', 'text', off).result, 'data');
  assert.equal(render('bold', 'text', off).result, 'markup');
});
test('CSP blocks the script, HttpOnly hides the cookie only', () => {
  assert.equal(render('event', 'text', { ...off, csp: true }).result, 'blocked');
  assert.equal(render('event', 'text', off).cookieRead, true);
  assert.equal(render('event', 'text', { ...off, httpOnly: true }).cookieRead, false);
  assert.equal(render('event', 'text', { ...off, httpOnly: true }).result, 'ran');
});
test('encoded output shows entities', () => {
  assert.ok(render('script', 'text', { ...off, encode: true }).html.includes('&lt;script&gt;'));
  assert.ok(render('breakout', 'attr', { ...off, encode: true }).html.includes('&quot;'));
});
