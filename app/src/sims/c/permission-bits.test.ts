import assert from 'node:assert/strict';
import { test } from 'node:test';
import { check, octal, symbolic } from './permission-bits.logic.ts';

test('số bát phân và chuỗi rwx', () => {
  assert.equal(octal(0o640), '640');
  assert.equal(octal(0o044), '044');
  assert.equal(symbolic(0o754), 'rwxr-xr--');
});
test('chỉ lớp khớp đầu tiên quyết định', () => {
  assert.deepEqual(check(0o044, 'lan', 'r', false), { cls: 'owner', ok: false });
  assert.deepEqual(check(0o604, 'minh', 'r', false), { cls: 'group', ok: false });
  assert.deepEqual(check(0o604, 'khach', 'r', false), { cls: 'others', ok: true });
});
test('root bỏ qua bit, trừ execute trên file không có x nào', () => {
  assert.equal(check(0o000, 'root', 'w', false).ok, true);
  assert.equal(check(0o644, 'root', 'x', false).ok, false);
  assert.equal(check(0o100, 'root', 'x', false).ok, true);
  assert.equal(check(0o000, 'root', 'x', true).ok, true);
});
