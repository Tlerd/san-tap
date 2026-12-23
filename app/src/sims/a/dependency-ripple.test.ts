/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import { edges, files, ripple, type FileId } from './dependency-ripple.logic.ts';

const names = (f: FileId, c: 'internal' | 'contract' | 'swap', i: boolean) => ripple(f, c, i).map((h) => h.file).sort();

test('đổi bên trong chỉ đụng một file', () => {
  for (const i of [false, true]) for (const f of files(i)) assert.deepEqual(names(f, 'internal', i), [f]);
});

test('thay repo: có interface chỉ đụng repo và main', () => {
  assert.deepEqual(names('repo', 'swap', false), ['main', 'repo', 'service', 'serviceTest']);
  assert.deepEqual(names('repo', 'swap', true), ['main', 'repo']);
});

test('interface không che được việc đổi hợp đồng', () => {
  assert.deepEqual(names('repo', 'contract', false), ['repo', 'service', 'serviceTest']);
  assert.deepEqual(names('repo', 'contract', true), ['fakeRepo', 'ports', 'repo', 'service']);
});

test('cạnh chỉ nối các file đang có', () => {
  for (const i of [false, true]) for (const e of edges(i)) assert.ok(files(i).includes(e.from) && files(i).includes(e.to));
  assert.deepEqual(names('pricing', 'contract', true), ['pricing', 'pricingTest', 'service']);
});
