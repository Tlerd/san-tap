import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { gatesOf, hops, init, isSettled, statusOf, step } from './attack-paths.ts';

const run = (props: Record<string, unknown>) => {
  let s = init(props);
  const n = hops(s).length;
  for (let i = 0; i < n; i++) s = step(s);
  return s;
};

describe('attack-paths logic', () => {
  it('injection lọt khi nối chuỗi và bị chặn khi tách dữ liệu khỏi lệnh hoặc danh sách cho phép', () => {
    const bad = run({ mode: 'injection', vector: 'path', separate: false, allowlist: false });
    assert.equal(gatesOf(bad).breached, true);
    assert.equal(statusOf(bad).tone, 'red');

    const sep = run({ mode: 'injection', vector: 'path', separate: true });
    assert.equal(gatesOf(sep).breached, false);
    assert.equal(gatesOf(sep).paramUp, true);

    const allow = run({ mode: 'injection', vector: 'sql', allowlist: true });
    assert.equal(gatesOf(allow).breached, false);
    assert.equal(gatesOf(allow).dtoUp, true);
  });

  it('XSS chạy khi thiếu cả mã hóa lẫn CSP, bị chặn bởi mã hóa hoặc CSP', () => {
    const bad = run({ mode: 'xss', sink: 'innerHTML', encode: false, csp: false });
    assert.equal(gatesOf(bad).breached, true);

    const enc = run({ mode: 'xss', sink: 'innerHTML', encode: true, csp: false });
    assert.equal(gatesOf(enc).breached, false);

    const cspOnly = run({ mode: 'xss', sink: 'innerHTML', encode: false, csp: true });
    assert.equal(gatesOf(cspOnly).breached, false);
    assert.equal(gatesOf(cspOnly).cspUp, true);
  });

  it('form POST với SameSite=None lọt qua không cần preflight; JSON preflight, Lax hoặc CSRF guard chặn được', () => {
    const bad = run({ mode: 'csrf', reqKind: 'form-post', samesite: 'none', csrfGuard: false });
    assert.equal(gatesOf(bad).breached, true);

    const json = run({ mode: 'csrf', reqKind: 'json-post', samesite: 'none', csrfGuard: false });
    assert.equal(gatesOf(json).breached, false);

    const lax = run({ mode: 'csrf', reqKind: 'form-post', samesite: 'lax', csrfGuard: false });
    assert.equal(gatesOf(lax).breached, false);

    const guard = run({ mode: 'csrf', reqKind: 'form-post', samesite: 'none', csrfGuard: true });
    assert.equal(gatesOf(guard).breached, false);
  });

  it('API mass-assignment bị chặn bởi DTO chặt', () => {
    const bad = run({ mode: 'api', flaw: 'mass-assign', dtoStrict: false });
    assert.equal(gatesOf(bad).breached, true);

    const safe = run({ mode: 'api', flaw: 'mass-assign', dtoStrict: true });
    assert.equal(gatesOf(safe).breached, false);
    assert.equal(gatesOf(safe).dtoUp, true);
  });

  it('kết thúc ở trạng thái settled và quay về 0 khi bước tiếp', () => {
    const done = run({ mode: 'api', dtoStrict: true });
    assert.equal(isSettled(done), true);
    assert.equal(step(done).pos, 0);
  });
});
