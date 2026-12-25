import { test } from 'node:test';
import assert from 'node:assert/strict';
import { specificity, winner } from './cascade.mjs';

const is = (selector, want) => assert.deepEqual(specificity(selector), want, `specificity('${selector}') muốn ${want}, nhận ${specificity(selector)}`);

test('đếm id, class, thẻ, attribute và pseudo', () => {
  is('#nav .item a', [1, 1, 1]);
  is('ul li.on:hover', [0, 2, 2]);
  is('input[type="text"]:focus::placeholder', [0, 2, 2]);
  is('*', [0, 0, 0]);
});

test('where tính 0, is/not/has lấy đối số mạnh nhất', () => {
  is(':where(#a, .b) p', [0, 0, 1]);
  is(':is(.a, #b) p', [1, 0, 1]);
  is('a:not(.x.y, .z)', [0, 2, 1]);
  is('div:has(:is(#a, .b))', [1, 0, 1]);
});

const d = (selector, value, extra = {}) => ({ selector, value, ...extra });
const pick = (decls, layers) => winner(decls, layers).value;

test('id thắng nhiều class, hòa thì luật sau thắng', () => {
  assert.equal(pick([d('#a', 'id'), d('.a.b.c.d.e.f.g.h.i.j.k', 'class')]), 'id', 'các cột không tràn sang nhau');
  assert.equal(pick([d('.a', 'trước'), d('.b', 'sau')]), 'sau');
});

test('important thắng specificity', () => {
  assert.equal(pick([d('p', 'quan trọng', { important: true }), d('#x', 'thường')]), 'quan trọng');
});

test('layer xét trước specificity, ngoài layer thắng', () => {
  const layers = ['base', 'ui'];
  assert.equal(pick([d('#x', 'base', { layer: 'base' }), d('p', 'ui', { layer: 'ui' })], layers), 'ui', 'layer khai sau thắng dù selector yếu');
  assert.equal(pick([d('p', 'ngoài'), d('#x', 'ui', { layer: 'ui' })], layers), 'ngoài');
});

test('important đảo thứ tự layer', () => {
  const layers = ['base', 'ui'];
  const imp = (value, layer) => d('p', value, { important: true, layer });
  assert.equal(pick([imp('base', 'base'), imp('ui', 'ui'), imp('ngoài')], layers), 'base', 'với important, layer khai sớm thắng và ngoài layer thua');
});
