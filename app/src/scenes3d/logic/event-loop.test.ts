import assert from 'node:assert/strict';
import { test } from 'node:test';
import { run, step, settled, framesOf, type Opts } from './event-loop.ts';

const last = (o: Partial<Opts>) => run({ scenario: 'order', split: false, heavy: false, ...o }).at(-1)!;

test('microtask chạy trước setTimeout', () => {
  assert.deepEqual(last({}).log, ['A', 'D', 'C', 'B']);
});
test('await trả quyền cho nơi gọi', () => {
  assert.deepEqual(last({ scenario: 'await' }).log, ['1', '2', '3', '4', '5']);
});
test('chia nhỏ việc thì cú bấm chờ ít hơn', () => {
  const whole = last({ scenario: 'block' }).clickWait!;
  const split = last({ scenario: 'block', split: true }).clickWait!;
  assert.ok(whole > 150, `${whole}`);
  assert.ok(split < 60, `${split}`);
});
test('tin tới đúng thứ tự, xử lý nặng thì dồn hàng', () => {
  const o = { scenario: 'push', split: false, heavy: true } as const;
  assert.deepEqual(run(o).at(-1)!.log.slice(1), ['Hiện tin 1', 'Hiện tin 2', 'Hiện tin 3']);
  assert.ok(Math.max(...run(o).map((f) => f.tasks.length)) >= 2);
  assert.equal(Math.max(...run({ ...o, heavy: false }).map((f) => f.tasks.length)), 1);
});
test('step dừng ở khung cuối', () => {
  let s = { scenario: 'order', split: false, heavy: false, pos: 0 } as const as Parameters<typeof step>[0];
  for (let i = 0; i < 100; i++) s = step(s);
  assert.ok(settled(s));
  assert.equal(s.pos, framesOf(s).length - 1);
});
