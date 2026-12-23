/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import { REPLICAS, done, initial, rollback, runToEnd, stuck, tick, totalFailed, valid, type Config } from './rolling-update.logic.ts';

const cfg = (o: Partial<Config> = {}): Config => ({ surge: 1, unavailable: 0, readiness: true, broken: false, ...o });

test('cả hai bằng 0 thì không hợp lệ và không chạy', () => {
  assert.ok(!valid({ surge: 0, unavailable: 0 }));
  const s = initial(cfg({ surge: 0 }));
  assert.equal(tick(s), s);
});

test('mọi cấu hình giữ đúng giới hạn surge và unavailable', () => {
  for (let surge = 0; surge <= 4; surge++)
    for (let unavailable = 0; unavailable <= 4; unavailable++) {
      if (!surge && !unavailable) continue;
      const s = runToEnd(initial(cfg({ surge, unavailable })));
      assert.ok(done(s), `${surge}/${unavailable}`);
      for (const f of s.history) {
        assert.ok(f.pods.length <= REPLICAS + surge);
        assert.ok(f.inService >= REPLICAS - unavailable);
      }
    }
});

test('readiness + maxUnavailable 0: không mất request', () => {
  assert.equal(totalFailed(runToEnd(initial(cfg()))), 0);
  assert.ok(totalFailed(runToEnd(initial(cfg({ surge: 0, unavailable: 2 })))) > 0);
  assert.ok(totalFailed(runToEnd(initial(cfg({ readiness: false })))) > 0);
});

test('bản mới hỏng: có readiness thì kẹt và an toàn; không có thì sập hết', () => {
  const safe = runToEnd(initial(cfg({ broken: true })));
  assert.ok(stuck(safe));
  assert.equal(totalFailed(safe), 0);
  const bad = runToEnd(initial(cfg({ broken: true, readiness: false })));
  assert.equal(bad.history.at(-1)!.failed, 100);
});

test('rollback đưa về 4 pod v1', () => {
  for (const readiness of [true, false]) {
    const s = runToEnd(rollback(runToEnd(initial(cfg({ broken: true, readiness })))));
    assert.ok(done(s));
    assert.ok(s.pods.every((p) => p.v === 1));
    assert.equal(s.history.at(-1)!.failed, 0);
  }
});
