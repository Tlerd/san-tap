/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import { WORK, formatKB, memoryKB, phases, simulate } from './goroutine-scheduler.logic.ts';

test('mọi đơn vị CPU được chạy đúng một lần, không G nào chạy trên hai P', () => {
  for (const input of [{ g: 1, p: 1, io: 0 }, { g: 7, p: 3, io: 0.5 }, { g: 40, p: 8, io: 0.8 }, { g: 3, p: 8, io: 0 }]) {
    const r = simulate(input);
    const cpu = phases(input.io).filter((x) => x.cpu).reduce((a, x) => a + x.left, 0);
    assert.equal(r.cpuUnits, cpu * input.g);
    assert.equal(r.ticks.at(-1)!.done, input.g);
    for (const t of r.ticks) {
      const running = t.run.filter((x) => x !== null);
      assert.equal(new Set(running).size, running.length);
      const seen = [...running, ...t.queues.flat(), ...t.parked];
      assert.equal(new Set(seen).size, seen.length);
    }
  }
});

test('P rảnh trộm việc của P0 nên nhanh hơn một P', () => {
  const one = simulate({ g: 8, p: 1, io: 0 });
  const four = simulate({ g: 8, p: 4, io: 0 });
  assert.equal(one.ticks.length, 8 * WORK);
  assert.equal(four.ticks.length, 2 * WORK);
  assert.ok(four.steals > 0);
  assert.equal(one.steals, 0);
});

test('chờ IO không giữ P', () => {
  const r = simulate({ g: 10, p: 1, io: 0.8 });
  assert.ok(r.ticks.length < 10 * WORK / 2);
  assert.ok(r.ticks.some((t) => t.parked.length > 1));
});

test('bộ nhớ', () => {
  const m = memoryKB(10_000);
  assert.equal(formatKB(m.goroutines), '19,5 MB');
  assert.equal(formatKB(m.threads), '9,8 GB');
});
