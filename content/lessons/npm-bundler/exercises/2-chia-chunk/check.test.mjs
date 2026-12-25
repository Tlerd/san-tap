import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bundle } from './bundle.mjs';

const m = (imports = [], dynamic = []) => ({ imports, dynamic });
const sorted = (x) => [...x].sort();
const before = (list, a, b) => assert.ok(list.indexOf(a) >= 0 && list.indexOf(a) < list.indexOf(b), `"${a}" phải đứng trước "${b}" trong ${list}`);

test('main theo thứ tự phụ thuộc, bỏ module không ai dùng', () => {
  const out = bundle({ app: m(['page']), page: m(['button']), button: m(), dead: m() }, 'app');
  assert.deepEqual(sorted(out.main), ['app', 'button', 'page'], 'module "dead" không được vào bundle');
  before(out.main, 'button', 'page');
  before(out.main, 'page', 'app');
});

test('import() tách chunk, không chép lại thứ đã ở main', () => {
  const out = bundle({ app: m(['ui'], ['admin']), ui: m(), admin: m(['ui', 'chart']), chart: m() }, 'app');
  assert.deepEqual(sorted(out.main), ['app', 'ui']);
  assert.deepEqual(sorted(out.lazy.admin ?? []), ['admin', 'chart']);
});

test('import() lồng trong chunk lười và đích đã ở main', () => {
  const out = bundle({ app: m(['ui'], ['admin', 'ui']), ui: m(), admin: m([], ['export']), export: m() }, 'app');
  assert.deepEqual(Object.keys(out.lazy).sort(), ['admin', 'export'], 'đích "ui" đã ở main nên không tách');
});

test('phụ thuộc chung của hai chunk lười vào shared', () => {
  const out = bundle({ app: m([], ['a', 'b']), a: m(['dates']), b: m(['dates']), dates: m() }, 'app');
  assert.deepEqual(out.shared, ['dates']);
  assert.deepEqual(out.lazy, { a: ['a'], b: ['b'] });
});

test('vòng import không làm treo', () => {
  const out = bundle({ app: m(['a']), a: m(['b']), b: m(['a']) }, 'app');
  assert.deepEqual(sorted(out.main), ['a', 'app', 'b']);
});

test('import module không tồn tại thì báo lỗi', () => {
  assert.throws(() => bundle({ app: m(['mat']) }, 'app'), /mat/, 'lỗi phải nêu tên module thiếu');
});
