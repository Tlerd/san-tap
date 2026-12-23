import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ackedLsn, create, killPrimary, read, wait, write } from './replication-lag.logic.ts';

const lags: [number, number] = [500, 3000];
const written = () => write(create(), lags, 'async');

test('a lagging replica returns stale data right after a write', () => assert.equal(read(written(), 'sticky', 2).read!.stale, true));
test('primary is never stale', () => assert.equal(read(written(), 'primary').read!.value, 1));
test('read-your-writes is never stale', () => {
  for (const p of ['ryw-wait', 'ryw-primary'] as const) {
    let s = written();
    for (let i = 0; i < 10; i++) assert.equal((s = read(s, p)).read!.stale, false);
  }
});
test('random replica can go back in time', () => {
  let s = wait(written(), 1000);
  let back = false;
  for (let i = 0; i < 20; i++) back = (s = read(s, 'any')).read!.backwards || back;
  assert.ok(back);
});
test('sticky replica never goes backwards', () => {
  let s = create();
  for (let i = 0; i < 20; i++) {
    s = read(wait(write(s, lags, 'async'), 700), 'sticky', 1);
    assert.equal(s.read!.backwards, false);
  }
});
test('async loses acknowledged writes when the primary dies', () => assert.equal(killPrimary(written()).dead!.lost, 1));
test('sync loses no acknowledged write', () => {
  let s = write(create(), lags, 'sync');
  assert.equal(ackedLsn(s), 0);
  assert.equal(killPrimary(s).dead!.lost, 0);
  assert.equal(killPrimary(s).dead!.unacked, 1);
  s = wait(s, 500);
  assert.equal(ackedLsn(s), 1);
  assert.equal(killPrimary(s).dead!.kept, 1);
});
