import assert from 'node:assert/strict';
import { test } from 'node:test';
import { escapeHtml, renderReview, safeUrl } from './review.mjs';

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = (s) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) =>
    e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : (NAMED[e] ?? m),
  );
const PAGE = /^<article><h3>([^<>]*)<\/h3><p>([^<>]*)<\/p>(?:<a href="([^"<>]*)">Website<\/a>)?<\/article>$/;

test('escapeHtml giữ nguyên nghĩa và không còn ký tự đặc biệt', () => {
  for (const s of ['<b>đậm</b>', `" onfocus="x`, "O'Brien", 'a & b &lt; c', 'Sân đẹp']) {
    const out = escapeHtml(s);
    assert.doesNotMatch(out, /[<>"']/, `Còn ký tự đặc biệt trong kết quả của ${JSON.stringify(s)}: ${out}`);
    assert.equal(decode(out), s, `Giải mã kết quả phải ra đúng ${JSON.stringify(s)}, nhận ${out}. Nhớ đổi & trước.`);
  }
});

test('safeUrl chỉ nhận http và https', () => {
  assert.ok(safeUrl('https://san3.example/lich'), 'URL https phải được nhận');
  assert.ok(safeUrl('http://san3.example'), 'URL http phải được nhận');
  for (const bad of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', '  javascript:alert(1)', 'java\tscript:alert(1)', 'data:text/html,x', 'vbscript:x', '/noi-bo', 'san3.example', '']) {
    assert.equal(safeUrl(bad), null, `${JSON.stringify(bad)} phải trả null. Hãy phân tích URL rồi xét protocol.`);
  }
});

test('tên, nội dung và đường link không tạo thêm thẻ hay thuộc tính', () => {
  const author = '<img src=x>';
  const body = `</p><script>x</script>`;
  const website = 'https://a.example/?q="><b>';
  const html = renderReview({ author, body, website });
  const m = PAGE.exec(html);
  assert.ok(m, `Trang phải đúng cấu trúc trong đề, không thêm thẻ nào. Nhận: ${html}`);
  assert.equal(decode(m[1]), author, 'Tên tác giả phải hiện nguyên chữ');
  assert.equal(decode(m[2]), body, 'Nội dung phải hiện nguyên chữ');
  assert.equal(decode(m[3] ?? ''), safeUrl(website), 'href phải là URL đã chuẩn hóa và đã mã hóa');
});

test('link nguy hiểm bị bỏ hẳn', () => {
  const html = renderReview({ author: 'An', body: 'ok', website: 'javascript:alert(1)' });
  assert.doesNotMatch(html, /<a\b|javascript/i, `Không được có thẻ <a> khi URL không an toàn. Nhận: ${html}`);
});
