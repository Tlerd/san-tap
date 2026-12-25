import { test } from 'node:test';
import assert from 'node:assert/strict';
import { maxSatisfying, satisfies } from './semver.mjs';

const table = (range, yes, no) => {
  for (const v of yes) assert.equal(satisfies(v, range), true, `${v} phải khớp "${range}"`);
  for (const v of no) assert.equal(satisfies(v, range), false, `${v} không được khớp "${range}"`);
};

test('caret giữ major, so bằng số', () => {
  table('^1.2.3', ['1.2.3', '1.10.0', '1.2.10'], ['1.2.2', '2.0.0', '0.9.0']);
});

test('caret trước 1.0 hẹp hơn', () => {
  table('^0.2.3', ['0.2.3', '0.2.9'], ['0.3.0', '1.0.0']);
  table('^0.0.3', ['0.0.3'], ['0.0.4', '0.1.0']);
});

test('tilde dừng ở minor kế', () => {
  table('~1.2.3', ['1.2.3', '1.2.99'], ['1.3.0', '1.2.2']);
});

test('nhiều điều kiện và hoặc', () => {
  table('>=1.2.0 <1.5.0', ['1.2.0', '1.4.9'], ['1.5.0', '1.1.9']);
  table('^1.0.0 || ^3.0.0', ['1.5.0', '3.1.0'], ['2.0.0']);
  table('*', ['0.0.1', '9.9.9'], []);
  table('2.0.0', ['2.0.0'], ['2.0.1']);
});

test('prerelease không lọt vào dải', () => {
  table('^1.2.3', [], ['1.3.0-beta.1']);
  table('1.3.0-beta.1', ['1.3.0-beta.1'], ['1.3.0']);
});

test('maxSatisfying chọn theo số, không theo chữ', () => {
  assert.equal(maxSatisfying(['1.9.0', '1.10.0', '2.0.0', '1.11.0-rc.1'], '^1.0.0'), '1.10.0');
  assert.equal(maxSatisfying(['1.0.0'], '^2.0.0'), null);
});
