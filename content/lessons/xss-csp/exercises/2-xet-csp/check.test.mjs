import assert from 'node:assert/strict';
import { test } from 'node:test';
import { allows } from './csp.mjs';

const P = 'https://santap.example';
const inline = (nonce) => ({ kind: 'inline', nonce });
const attr = { kind: 'attr' };
const ext = (url, insertedBy = 'html', nonce) => ({ kind: 'external', url, insertedBy, nonce });
const is = (sources, script, want, why) => assert.equal(allows(sources, script, P), want, `${sources.join(' ')} với ${JSON.stringify(script)}: muốn ${want}. ${why}`);

test('self và nguồn host khi không có strict-dynamic', () => {
  is(["'self'"], ext('/app.js'), true, "File cùng origin.");
  is(["'self'"], ext('https://evil.example/a.js'), false, 'Khác origin.');
  is(["'self'"], inline(), false, "'self' không cho script viết thẳng.");
  is(["'self'"], attr, false, "'self' không cho thuộc tính sự kiện.");
  is(['https://cdn.example'], ext('https://cdn.example/x.js'), true, 'Đúng origin của nguồn host.');
  is(['https://cdn.example'], ext('https://cdn.example.evil.example/x.js'), false, 'So origin, không so tiền tố chuỗi.');
  is(["'none'"], ext('/app.js'), false, "'none' chặn tất cả.");
});

test('nonce và unsafe-inline', () => {
  is(["'unsafe-inline'"], inline(), true, 'Không có nonce thì unsafe-inline có hiệu lực.');
  is(["'unsafe-inline'"], attr, true, 'Cả thuộc tính sự kiện.');
  is(["'unsafe-inline'", "'nonce-abc'"], inline(), false, 'Có nonce thì unsafe-inline mất tác dụng.');
  is(["'unsafe-inline'", "'nonce-abc'"], attr, false, 'Cả với thuộc tính sự kiện.');
  is(["'nonce-abc'"], inline('abc'), true, 'Nonce khớp.');
  is(["'nonce-abc'"], inline('xyz'), false, 'Nonce sai.');
  is(["'nonce-abc'"], { kind: 'attr', nonce: 'abc' }, false, 'Nonce không áp cho thuộc tính sự kiện.');
});

test('strict-dynamic', () => {
  const s = ["'self'", 'https://cdn.example', "'unsafe-inline'", "'nonce-abc'", "'strict-dynamic'"];
  is(s, ext('/app.js'), false, "'strict-dynamic' làm 'self' mất tác dụng.");
  is(s, ext('https://cdn.example/x.js'), false, 'Nguồn host cũng mất tác dụng.');
  is(s, ext('/app.js', 'html', 'abc'), true, 'Nonce vẫn dùng được.');
  is(s, ext('https://cdn.example/x.js', 'trusted'), true, 'Script đã tin được nạp thêm script.');
  is(s, inline(), false, 'unsafe-inline bị bỏ qua.');
  is(["'unsafe-inline'", "'strict-dynamic'"], attr, false, "Riêng 'strict-dynamic' cũng tắt unsafe-inline.");
});

test('không có nguồn nào cho phép', () => {
  is([], ext('/app.js'), false, 'Danh sách rỗng.');
  is(["'nonce-abc'"], ext('/app.js', 'trusted'), false, "Không có 'strict-dynamic' thì sự tin cậy không truyền.");
});
