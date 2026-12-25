import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHolds } from './holds.mjs';

const clock = () => {
  let t = 1000;
  const now = () => t;
  now.pass = (ms) => (t += ms);
  return now;
};

test('người thứ hai không giữ được chỗ đang có chủ', () => {
  const h = createHolds(clock(), 300);
  assert.equal(h.hold('19:00', 'an'), true);
  assert.equal(h.hold('19:00', 'binh'), false, 'An đang giữ: Bình phải nhận false');
  assert.equal(h.holder('19:00'), 'an');
});

test('đúng mốc hết hạn thì người khác giữ được', () => {
  const now = clock();
  const h = createHolds(now, 300);
  h.hold('19:00', 'an');
  now.pass(299);
  assert.equal(h.holder('19:00'), 'an', 'còn 1 ms thì An vẫn giữ');
  now.pass(1);
  assert.equal(h.holder('19:00'), null, 'đúng mốc hết hạn thì không còn ai giữ');
  assert.equal(h.hold('19:00', 'binh'), true);
});

test('chính chủ gọi lại thì gia hạn', () => {
  const now = clock();
  const h = createHolds(now, 300);
  h.hold('19:00', 'an');
  now.pass(200);
  assert.equal(h.hold('19:00', 'an'), true);
  now.pass(200);
  assert.equal(h.holder('19:00'), 'an', 'gia hạn ở mốc 200 thì tới mốc 400 vẫn còn');
});

test('chỉ chủ chỗ mới bỏ được', () => {
  const h = createHolds(clock(), 300);
  h.hold('19:00', 'an');
  assert.equal(h.release('19:00', 'binh'), false, 'Bình không được bỏ chỗ của An');
  assert.equal(h.release('19:00', 'an'), true);
  assert.equal(h.holder('19:00'), null);
});

test('hàm tách khỏi object vẫn chạy', () => {
  const { hold, holder, release } = createHolds(clock(), 300);
  assert.equal(hold('20:00', 'an'), true, 'tách hàm ra gọi riêng không được dựa vào this');
  assert.equal(holder('20:00'), 'an');
  assert.equal(release('20:00', 'an'), true);
});

test('hai kho độc lập, và dữ liệu không lộ ra ngoài', () => {
  const a = createHolds(clock(), 300);
  const b = createHolds(clock(), 300);
  a.hold('19:00', 'an');
  assert.equal(b.holder('19:00'), null, 'Map ở đầu module làm hai kho dùng chung dữ liệu');
  assert.deepEqual(Object.keys(a).sort(), ['hold', 'holder', 'release'], 'chỉ trả ba hàm, không trả Map');
});
