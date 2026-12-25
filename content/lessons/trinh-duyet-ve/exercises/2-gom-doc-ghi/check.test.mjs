import test from 'node:test';
import assert from 'node:assert/strict';
import { createScheduler } from './scheduler.mjs';

function setup() {
  const frames = [];
  const s = createScheduler((cb) => frames.push(cb));
  const frame = () => frames.shift()?.();
  return { s, frames, frame };
}

test('300 ô chỉ tính layout một lần', () => {
  const { s, frame } = setup();
  let dirty = true;
  let layouts = 0;
  const read = () => {
    if (dirty) layouts++;
    dirty = false;
    return 400;
  };
  for (let i = 0; i < 300; i++) {
    s.measure(() => {
      const w = read();
      s.mutate(() => {
        dirty = true;
        assert.equal(w, 400);
      });
    });
  }
  assert.equal(layouts, 0, 'chưa tới khung hình thì chưa được chạy gì');
  frame();
  assert.equal(layouts, 1, `đọc xen ghi: layout bị tính ${layouts} lần, muốn 1`);
});

test('một khung, đọc trước ghi sau, giữ thứ tự', () => {
  const { s, frames, frame } = setup();
  const log = [];
  s.mutate(() => log.push('ghi1'));
  s.measure(() => log.push('doc1'));
  s.mutate(() => log.push('ghi2'));
  s.measure(() => log.push('doc2'));
  assert.equal(frames.length, 1, 'cả đợt chỉ xin một khung');
  frame();
  assert.deepEqual(log, ['doc1', 'doc2', 'ghi1', 'ghi2']);
});

test('đọc trong lúc ghi thì sang khung sau', () => {
  const { s, frames, frame } = setup();
  const log = [];
  s.mutate(() => {
    log.push('ghi1');
    s.measure(() => log.push('doc-sau'));
  });
  s.mutate(() => log.push('ghi2'));
  frame();
  assert.deepEqual(log, ['ghi1', 'ghi2'], 'đọc ngay giữa các lệnh ghi sẽ ép layout');
  assert.equal(frames.length, 1, 'phải xin khung mới cho việc đọc vừa thêm');
  frame();
  assert.deepEqual(log, ['ghi1', 'ghi2', 'doc-sau']);
});

test('khung sau vẫn hoạt động bình thường', () => {
  const { s, frames, frame } = setup();
  const log = [];
  s.measure(() => log.push('a'));
  frame();
  s.mutate(() => log.push('b'));
  assert.equal(frames.length, 1, 'sau khi chạy xong, việc mới phải xin khung mới');
  frame();
  assert.deepEqual(log, ['a', 'b']);
});

test('một việc lỗi không làm mất việc khác', () => {
  const { s, frame } = setup();
  const log = [];
  s.measure(() => {
    throw new Error('hỏng');
  });
  s.measure(() => log.push('đọc'));
  s.mutate(() => log.push('ghi'));
  assert.throws(frame, /hỏng/, 'lỗi vẫn phải được ném ra để bạn nhìn thấy');
  assert.deepEqual(log, ['đọc', 'ghi']);
});
