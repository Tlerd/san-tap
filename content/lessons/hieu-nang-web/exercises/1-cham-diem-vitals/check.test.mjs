import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clsOf, inpOf, summarize } from './vitals.mjs';

const shift = (at, value, hadRecentInput = false) => ({ at, value, hadRecentInput });
const near = (got, want, message) => assert.ok(Math.abs(got - want) < 1e-9, `${message}: muốn ${want}, nhận ${got}`);

test('CLS lấy cửa sổ lớn nhất, không cộng hết', () => {
  near(clsOf([shift(200, 0.05), shift(900, 0.04), shift(3000, 0.08), shift(3500, 0.02)]), 0.1, 'khoảng trống 2100ms tách cửa sổ');
});

test('CLS cắt cửa sổ ở 5 giây dù các lần dịch sát nhau', () => {
  const shifts = Array.from({ length: 8 }, (_, i) => shift(i * 900, 0.01));
  near(clsOf(shifts), 0.06, 'cửa sổ đầu gồm các mốc 0 tới 4500ms');
});

test('CLS bỏ dịch chuyển do người dùng gây ra', () => {
  near(clsOf([shift(100, 0.3, true), shift(2000, 0.05)]), 0.05, 'hadRecentInput phải bị bỏ');
  assert.equal(clsOf([]), 0);
});

test('INP là tương tác chậm nhất, bỏ một cái cho mỗi 50', () => {
  assert.equal(inpOf([80, 600, 120]), 600, 'ít tương tác thì lấy cái chậm nhất');
  const many = Array.from({ length: 100 }, (_, i) => i + 1);
  assert.equal(inpOf(many), 98, '100 tương tác thì bỏ 2 cái cao nhất');
  assert.equal(inpOf([]), null);
});

test('p75 tính riêng cho điện thoại và máy tính', () => {
  const views = [
    ...[1200, 9000, 2000, 2100].map((lcp) => ({ device: 'desktop', lcp })),
    ...[5000, 4100, 4500, 800].map((lcp) => ({ device: 'mobile', lcp })),
  ];
  assert.deepEqual(summarize(views), { desktop: { p75: 2100, rating: 'good' }, mobile: { p75: 4500, rating: 'poor' } });
});

test('đúng 2500ms vẫn là tốt', () => {
  assert.equal(summarize([{ device: 'mobile', lcp: 2500 }]).mobile.rating, 'good');
  assert.equal(summarize([{ device: 'mobile', lcp: 4000 }]).mobile.rating, 'needs-improvement');
});
