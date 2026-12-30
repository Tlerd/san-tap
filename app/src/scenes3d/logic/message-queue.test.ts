import test from 'node:test';
import assert from 'node:assert/strict';
import { mqDefaults, mqLag, mqRun, mqSettled, mqStep, type MqState } from './message-queue.ts';

const play = (s: MqState) => {
  for (let i = 0; i < 100 && !mqSettled(s); i++) s = mqStep(s);
  return mqRun(s);
};

test('không key thì bản sao bị lùi, có key hoặc chốt version thì không', () => {
  assert.ok(play({ ...mqDefaults, mode: 'order', keyed: false }).back > 0);
  assert.equal(play({ ...mqDefaults, mode: 'order' }).back, 0);
  const checked = play({ ...mqDefaults, mode: 'order', keyed: false, check: true });
  assert.equal(checked.back, 0);
  assert.ok(checked.skipped > 0);
});

test('một consumer thì lag dồn lại, consumer thứ tư không giúp thêm', () => {
  const at = (consumers: 1 | 3 | 4) => {
    let s: MqState = { ...mqDefaults, mode: 'load', consumers };
    for (let i = 0; i < 8; i++) s = mqStep(s);
    return mqLag(mqRun(s));
  };
  assert.ok(at(1) > at(3));
  assert.equal(at(3), at(4));
});

test('lọc trùng theo ID cho số đếm đúng', () => {
  const raw = play({ ...mqDefaults, mode: 'dedupe' });
  assert.ok(raw.counted > raw.total);
  const clean = play({ ...mqDefaults, mode: 'dedupe', dedupe: true });
  assert.equal(clean.counted, clean.total);
});

test('phát lại: tách handler thì không gửi lại thư', () => {
  assert.equal(play({ ...mqDefaults, mode: 'replay', split: true }).mails, 0);
  assert.equal(play({ ...mqDefaults, mode: 'replay' }).mails, 9);
});

test('outbox và inbox: không mất tin, không cộng điểm hai lần', () => {
  const none = play({ ...mqDefaults, mode: 'outbox', outbox: false });
  assert.ok(none.lost > 0);
  const box = play({ ...mqDefaults, mode: 'outbox' });
  assert.equal(box.lost, 0);
  assert.ok(box.points > box.orders);
  const inbox = play({ ...mqDefaults, mode: 'outbox', dedupe: true });
  assert.equal(inbox.points, inbox.orders);
});

test('đổi cấu hình thì chạy lại từ đầu', () => {
  const s = mqStep({ ...mqDefaults });
  assert.equal(mqRun({ ...s, groups: 2 }).t, 0);
});
