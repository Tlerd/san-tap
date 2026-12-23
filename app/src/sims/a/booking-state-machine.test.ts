/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import { EVENTS, STATUSES, apply, initial, isFinal, legalMove, problems, refusal, setRaw } from './booking-state-machine.logic.ts';

test('đúng 6 cặp trạng thái hợp lệ', () => {
  const moves = STATUSES.flatMap((f) => STATUSES.filter((t) => legalMove(f, t)).map((t) => `${f}>${t}`));
  assert.deepEqual(moves.sort(), ['CONFIRMED>CANCELLED', 'PENDING>CANCELLED', 'PENDING>CONFIRMED', 'PENDING>EXPIRED', 'PENDING>REJECTED']);
});

test('trạng thái cuối từ chối mọi sự kiện', () => {
  for (const s of STATUSES.filter(isFinal)) for (const e of EVENTS) assert.ok(refusal(s, e.id));
});

test('quy tắc 6 giờ chỉ áp dụng cho CONFIRMED', () => {
  assert.equal(refusal('PENDING', 'cancelLate'), null);
  assert.match(refusal('CONFIRMED', 'cancelLate')!, /gọi chủ sân/);
  assert.equal(refusal('CONFIRMED', 'cancel'), null);
  assert.equal(refusal('CONFIRMED', 'ownerCancel'), null);
  assert.ok(refusal('PENDING', 'ownerCancel'));
});

test('đóng gói thì trạng thái không đổi khi sai; không đóng gói thì hỏng', () => {
  const rejected = apply(initial, 'reject', true);
  assert.equal(apply(rejected, 'confirm', true).status, 'REJECTED');
  const bad = apply(rejected, 'confirm', false);
  assert.equal(bad.status, 'CONFIRMED');
  assert.deepEqual(bad.broken, ['REJECTED → CONFIRMED']);
  const back = setRaw(apply(initial, 'confirm', true), 'PENDING');
  assert.equal(back.broken.length, 1);
  assert.equal(problems(back).length, 1);
});
