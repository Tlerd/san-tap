import { test } from 'node:test';
import assert from 'node:assert/strict';
import { processInSlices } from './slices.mjs';

function setup(costMs = 20) {
  let time = 0;
  const done = [];
  const yields = [];
  const work = (x) => ((time += costMs), done.push(x), x * 2);
  const options = {
    now: () => time,
    yieldToMain: async () => {
      yields.push(done.length);
      time += 1000;
    },
  };
  return { work, options, done, yields };
}

test('kết quả đủ và đúng thứ tự', async () => {
  const { work, options } = setup();
  assert.deepEqual(await processInSlices([1, 2, 3, 4], work, options), [2, 4, 6, 8]);
});

test('nhường khi khúc đã đủ 50ms, không nhường sau mỗi item', async () => {
  const { work, options, yields } = setup(20);
  await processInSlices([1, 2, 3, 4, 5, 6, 7], work, options);
  assert.deepEqual(yields, [3, 6], 'mỗi item 20ms thì nhường sau item thứ 3 và thứ 6');
});

test('việc ngắn thì không nhường', async () => {
  const { work, options, yields } = setup(1);
  await processInSlices([1, 2, 3], work, options);
  assert.deepEqual(yields, []);
});

test('không nhường sau item cuối', async () => {
  const { work, options, yields } = setup(60);
  await processInSlices([1, 2], work, options);
  assert.deepEqual(yields, [1]);
});

test('hủy trong lúc nhường thì dừng', async () => {
  const { work, options, done } = setup(60);
  const controller = new AbortController();
  const inner = options.yieldToMain;
  options.yieldToMain = async () => {
    await inner();
    controller.abort(new Error('rời trang'));
  };
  await assert.rejects(processInSlices([1, 2, 3], work, { ...options, signal: controller.signal }), /rời trang/);
  assert.deepEqual(done, [1], 'không được làm thêm item sau khi bị hủy');
});
