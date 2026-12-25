import { test } from 'node:test';
import assert from 'node:assert/strict';
import { settleLimited } from './pool.mjs';

const flush = () => new Promise((r) => setImmediate(r));

function jobs() {
  const open = new Map();
  let running = 0;
  let peak = 0;
  const work = (item) => {
    running++;
    peak = Math.max(peak, running);
    return new Promise((resolve, reject) => {
      const end = (f) => (v) => {
        running--;
        open.delete(item);
        f(v);
      };
      open.set(item, { resolve: end(resolve), reject: end(reject) });
    });
  };
  return { work, open, peak: () => peak };
}

async function drain(j, order = (keys) => keys[0]) {
  await flush();
  while (j.open.size) {
    const key = order([...j.open.keys()]);
    j.open.get(key).resolve(key * 10);
    await flush();
  }
}

test('không quá limit việc chạy cùng lúc', async () => {
  const j = jobs();
  const done = settleLimited([1, 2, 3, 4, 5], 2, j.work);
  await drain(j);
  await done;
  assert.equal(j.peak(), 2, `muốn tối đa 2 việc cùng lúc, nhận ${j.peak()}`);
});

test('xong một việc thì việc kế bắt đầu ngay', async () => {
  const j = jobs();
  const done = settleLimited([1, 2, 3, 4], 2, j.work);
  await flush();
  j.open.get(2)?.resolve(20);
  await flush();
  assert.deepEqual([...j.open.keys()], [1, 3], 'việc 2 xong thì việc 3 phải chạy, dù việc 1 còn chậm (đừng chia lô)');
  await drain(j);
  await done;
});

test('kết quả đúng thứ tự vào, dù xong lộn xộn', async () => {
  const j = jobs();
  const done = settleLimited([1, 2, 3], 3, j.work);
  await drain(j, (keys) => keys.at(-1));
  assert.deepEqual(await done, [
    { status: 'fulfilled', value: 10 },
    { status: 'fulfilled', value: 20 },
    { status: 'fulfilled', value: 30 },
  ]);
});

test('một việc lỗi, kể cả lỗi ném ngay, không dừng việc khác', async () => {
  const bad = new Error('sân đóng cửa');
  const out = await settleLimited([1, 2, 3], 1, (n) => {
    if (n === 1) throw bad;
    return n === 2 ? Promise.reject(bad) : Promise.resolve('ok');
  });
  assert.deepEqual(out, [
    { status: 'rejected', reason: bad },
    { status: 'rejected', reason: bad },
    { status: 'fulfilled', value: 'ok' },
  ]);
});

test('danh sách rỗng trả mảng rỗng', async () => {
  assert.deepEqual(await settleLimited([], 3, () => Promise.resolve()), []);
});
