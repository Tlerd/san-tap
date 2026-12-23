/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import { build, type Change } from './image-layers.logic.ts';

const rebuilt = (change: Change, swapped = false, multi = false) => build({ change, swapped, multi }).layers.filter((l) => !l.cached).map((l) => l.id);

test('đổi code giữ cache tải thư viện khi COPY go.mod đứng trước', () => {
  assert.deepEqual(rebuilt('code'), ['src', 'compile']);
  assert.deepEqual(rebuilt('code', true), ['src', 'download', 'mod', 'compile']);
  assert.ok(build({ change: 'code', swapped: true, multi: false }).seconds > build({ change: 'code', swapped: false, multi: false }).seconds);
});

test('không đổi, đổi thư viện, đổi base', () => {
  assert.deepEqual(rebuilt('nothing', false, true), []);
  assert.deepEqual(rebuilt('deps'), ['mod', 'download', 'src', 'compile']);
  assert.deepEqual(rebuilt('base'), ['base', 'mod', 'download', 'src', 'compile']);
  assert.deepEqual(rebuilt('code', false, true), ['src', 'compile', 'copybin']);
});

test('multi-stage nhỏ hơn nhiều', () => {
  assert.equal(build({ change: 'nothing', swapped: false, multi: true }).finalMB, 28);
  assert.equal(build({ change: 'nothing', swapped: false, multi: false }).finalMB, 1175);
});
