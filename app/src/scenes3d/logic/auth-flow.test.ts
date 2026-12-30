import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { allowed, init, messages, roleOnly, step } from './auth-flow.ts';

const last = (p: Record<string, unknown>) => messages(init(p)).at(-1)!;

describe('auth flow', () => {
  it('IDOR bị chặn khi câu truy vấn kiểm chủ đơn', () => {
    assert.equal(last({ mode: 'password', attack: 'idor' }).tone, 'red');
    assert.equal(last({ mode: 'password', attack: 'idor', guard: true }).item, 'deny');
  });
  it('TOTP chặn mật khẩu lộ nhưng không chặn lừa đảo, passkey chặn cả hai', () => {
    assert.equal(last({ mode: 'mfa', attack: 'leaked', factor: 'totp' }).item, 'deny');
    assert.equal(last({ mode: 'mfa', attack: 'phish', factor: 'totp' }).item, 'session');
    assert.equal(last({ mode: 'mfa', attack: 'phish', factor: 'passkey' }).item, 'deny');
    assert.equal(last({ mode: 'mfa', attack: 'leaked', factor: 'none' }).item, 'session');
  });
  it('PKCE và kiểm aud chặn được hai kiểu tấn công', () => {
    const got = (p: Record<string, unknown>) => messages(init({ mode: 'oauth', ...p })).filter((m) => m.to === 'thief').map((m) => m.item);
    assert.ok(got({ attack: 'code' }).includes('access'));
    assert.deepEqual(got({ attack: 'code', guard: true }), ['code', 'deny']);
    assert.deepEqual(got({ attack: 'aud' }), ['session']);
    assert.deepEqual(got({ attack: 'aud', guard: true }), ['deny']);
  });
  it('xoay vòng refresh token phát hiện token cũ quay lại', () => {
    assert.equal(last({ mode: 'refresh', attack: 'stolen' }).to, 'thief');
    const m = messages(init({ mode: 'refresh', attack: 'stolen', guard: true }));
    assert.ok(m.some((x) => x.to === 'thief' && x.item === 'deny'));
  });
  it('chỉ kiểm vai thì hở, kiểm đủ thì từ chối mặc định', () => {
    assert.equal(roleOnly('other', 'view'), true);
    assert.equal(allowed('other', 'view'), false);
    assert.equal(allowed('staff', 'refund'), false);
    assert.equal(last({ mode: 'role' }).tone, 'red');
    assert.equal(last({ mode: 'role', guard: true }).item, 'deny');
  });
  it('bước đi hết thì quay lại', () => {
    let s = init({});
    for (let i = 0; i < messages(s).length; i++) s = step(s);
    assert.equal(step(s).pos, 0);
  });
});
