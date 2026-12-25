import assert from 'node:assert/strict';
import { test } from 'node:test';
import { START, autoColumns, axes, css } from './flex-grid.logic.ts';

test('CSS sinh đúng theo chế độ', () => {
  assert.match(css(START), /display: flex;\n  flex-direction: row;/);
  assert.match(css({ ...START, mode: 'grid', template: 1 }), /grid-template-columns: 80px 1fr;/);
  assert.doesNotMatch(css({ ...START, mode: 'grid' }), /justify/);
});
test('auto-fit và trục', () => {
  assert.equal(autoColumns(320, 8), 3);
  assert.equal(autoColumns(286, 8), 3);
  assert.equal(autoColumns(285, 8), 2);
  assert.match(axes('column').main, /dọc/);
});
