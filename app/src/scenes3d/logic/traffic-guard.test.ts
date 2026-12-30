import test from 'node:test';
import assert from 'node:assert/strict';
import { BUCKET_CAP, tgDefaults, tgRun, tgSettled, tgStep, type TgState } from './traffic-guard.ts';

const play = (s: TgState) => {
  for (let i = 0; i < 100 && !tgSettled(s); i++) s = tgStep(s);
  return tgRun(s);
};

test('token bucket cho đợt dồn đầu rồi giữ đúng tốc độ nạp', () => {
  let s: TgState = { ...tgDefaults, rate: 8 };
  s = tgStep(s);
  assert.equal(tgRun(s).ok, BUCKET_CAP);
  s = tgStep(s);
  assert.equal(tgRun(s).ok, BUCKET_CAP + 2);
});

test('giới hạn hàng chờ thì không có việc làm ra vô ích', () => {
  const base: TgState = { ...tgDefaults, mode: 'overload', rate: 6 };
  assert.equal(play(base).wasted, 0);
  assert.ok(play({ ...base, limit: false }).wasted > 0);
  assert.equal(play({ ...base, limit: false, closed: true }).wasted, 0);
});

test('cầu dao giữ cho xem lịch không kẹt', () => {
  const base: TgState = { ...tgDefaults, mode: 'breaker' };
  assert.ok(play(base).wasted > play({ ...base, timeout: true, breaker: true }).wasted);
});

test('gửi lại ngay dồn nhiều lời gọi hơn backoff', () => {
  const calls = (policy: 'now' | 'backoff') => play({ ...tgDefaults, mode: 'retry', policy }).calls.slice(0, 5).reduce((a, b) => a + b, 0);
  assert.ok(calls('now') > calls('backoff'));
  assert.equal(play({ ...tgDefaults, mode: 'retry', policy: 'backoff' }).ok, 6);
});

test('phòng chờ cho hết người vào', () => {
  assert.equal(play({ ...tgDefaults, mode: 'room', rate: 2 }).ok, 24);
});
