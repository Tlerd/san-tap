import assert from 'node:assert/strict';
import { test } from 'node:test';
import { consume, create, lag, owned, produce, tick, type Config, type State } from './partition-log.logic.ts';

const c: Config = { partitions: 3, consumers: 3, keyMode: 'booking', poisonMode: 'retry' };
const run = (cfg: Config, n: number, s: State = create(cfg.partitions)) => {
  for (let i = 0; i < n; i++) s = tick(s, cfg);
  return s;
};

test('more consumers than partitions leaves some idle', () => {
  assert.deepEqual(owned(3, 5, 4), []);
  assert.deepEqual(owned(4, 2, 0), [0, 2]);
});
test('booking key keeps the order of one booking', () => {
  for (const consumers of [1, 2, 3, 5]) assert.equal(run({ ...c, consumers }, 200).outOfOrder, 0);
});
test('random key loses the order', () => assert.ok(run({ ...c, keyMode: 'random' }, 200).outOfOrder > 0));
test('poison with retry in place blocks its partition', () => {
  let s = run(c, 30, produce(create(3), c, true));
  const p = s.logs.findIndex((l) => l[0]?.poison);
  assert.equal(s.offsets[p], 0);
  assert.ok(lag(s, p) > 1);
  assert.equal(s.dlq.length, 0);
});
test('poison goes to the DLQ after 3 attempts and the partition moves on', () => {
  const cfg: Config = { ...c, poisonMode: 'dlq' };
  let s = produce(create(3), cfg, true);
  const p = s.logs.findIndex((l) => l.length);
  for (let i = 0; i < 3; i++) s = consume(s, cfg);
  assert.equal(s.dlq.length, 1);
  assert.equal(s.offsets[p], 1);
});
