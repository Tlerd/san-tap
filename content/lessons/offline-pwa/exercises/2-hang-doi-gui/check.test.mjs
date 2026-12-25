import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createOutbox } from './outbox.mjs';

function setup(script = []) {
  let saved = null;
  let n = 0;
  const sent = [];
  const storage = { load: () => structuredClone(saved), save: (s) => (saved = structuredClone(s)) };
  const send = async ({ key, command }) => {
    sent.push(`${command}:${key}`);
    const next = script.shift() ?? 200;
    if (next === 'net') throw new TypeError('offline');
    return { status: next };
  };
  const open = () => createOutbox({ storage, send, newKey: () => `k${++n}` });
  return { open, sent, script };
}
const commands = (list) => list.map((x) => x.command);

test('lỗi mạng thì dừng và giữ thứ tự', async () => {
  const s = setup(['net']);
  const box = s.open();
  box.add('a');
  box.add('b');
  await box.flush();
  assert.deepEqual(s.sent, ['a:k1'], 'lệnh sau không được vượt lên trước');
  assert.deepEqual(commands(box.pending()), ['a', 'b']);
});

test('gửi lại dùng đúng khóa cũ, kể cả sau khi mở lại app', async () => {
  const s = setup([503]);
  const first = s.open();
  first.add('a');
  await first.flush();
  const second = s.open();
  assert.deepEqual(commands(second.pending()), ['a'], 'hàng đợi phải còn sau khi mở lại');
  await second.flush();
  assert.deepEqual(s.sent, ['a:k1', 'a:k1'], 'khóa phải tạo một lần khi add');
  assert.deepEqual(second.pending(), []);
});

test('409 sang danh sách lỗi và đi tiếp', async () => {
  const s = setup([409]);
  const box = s.open();
  box.add('a');
  box.add('b');
  await box.flush();
  assert.deepEqual(box.failed(), [{ key: 'k1', command: 'a', status: 409 }]);
  assert.deepEqual(box.pending(), []);
  assert.deepEqual(s.open().failed().length, 1, 'danh sách lỗi cũng phải lưu');
});

test('429 là chờ, không phải hỏng', async () => {
  const s = setup([429]);
  const box = s.open();
  box.add('a');
  await box.flush();
  assert.deepEqual(commands(box.pending()), ['a']);
  assert.deepEqual(box.failed(), []);
});

test('hai lần flush cùng lúc chỉ gửi một lần', async () => {
  const s = setup();
  const box = s.open();
  box.add('a');
  await Promise.all([box.flush(), box.flush()]);
  assert.deepEqual(s.sent, ['a:k1']);
});

test('lệnh thêm trong lúc đang flush không bị mất', async () => {
  const s = setup();
  const box = s.open();
  box.add('a');
  const running = box.flush();
  box.add('b');
  await running;
  await box.flush();
  assert.deepEqual(s.sent, ['a:k1', 'b:k2']);
  assert.deepEqual(box.pending(), []);
});
