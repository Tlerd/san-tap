import { test } from 'node:test';
import assert from 'node:assert/strict';
import { render, serverDocument, clientBoot } from './hydrate.mjs';

const NOW = 1_800_000_000_000;
const state = (title = 'Đôi nam') => ({ now: NOW, matches: [{ title, startAt: NOW + 90 * 60000 + 1000 }] });
const rootOf = (doc) => doc.slice('<div id="root">'.length, doc.indexOf('</div><script'));

function withClock(at, work) {
  const real = Date.now;
  Date.now = () => at;
  try {
    return work();
  } finally {
    Date.now = real;
  }
}

test('vẽ đúng số phút theo now của state', () => {
  assert.equal(withClock(0, () => render(state())), '<ul><li>Đôi nam: còn 90 phút</li></ul>', 'render phải dùng state.now, không dùng đồng hồ máy');
});

test('client chậm hơn server vẫn vẽ giống hệt', () => {
  const doc = withClock(NOW, () => serverDocument(state()));
  const boot = withClock(NOW + 5 * 60000, () => clientBoot(doc));
  assert.equal(boot.html, rootOf(doc), 'lần vẽ đầu ở client phải trùng HTML server, nếu không là mismatch');
});

test('tên trận không thành thẻ HTML', () => {
  const html = render(state('Vui <b>& khỏe'));
  assert.ok(html.includes('Vui &lt;b&gt;&amp; khỏe'), `tên phải được escape, nhận ${html}`);
});

test('tên chứa thẻ đóng script không làm đứt dữ liệu', () => {
  const title = 'Kèo </script> tối';
  const doc = serverDocument(state(title));
  assert.equal(doc.split('</script>').length - 1, 1, 'chỉ được có một thẻ đóng script, là thẻ của chính bạn');
  assert.equal(clientBoot(doc).state.matches[0].title, title, 'đọc lại phải ra đúng tên gốc');
});
