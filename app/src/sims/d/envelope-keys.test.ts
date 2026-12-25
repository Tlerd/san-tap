import assert from 'node:assert/strict';
import { test } from 'node:test';
import { create, encrypt, readable, rotateData, rotateMaster } from './envelope-keys.logic.ts';

test('rotating the master key rewraps keys only', () => {
  const s = create();
  const n = rotateMaster(s);
  assert.equal(n.master, 2);
  assert.ok(n.keys.every((k) => k.wrappedBy === 2));
  assert.deepEqual(n.records, s.records);
  assert.deepEqual(n.work, { rewrapped: 2, reencrypted: 0 });
});
test('rotating one data key re-encrypts only its records', () => {
  const n = rotateData(create(), 'K1');
  assert.deepEqual(n.work, { rewrapped: 1, reencrypted: n.records.filter((r) => r.key === 'K1').length });
  assert.ok(n.records.every((r) => r.version === (r.key === 'K1' ? 2 : 1)));
});
test('new record uses the current key version', () => {
  const n = encrypt(rotateData(create(), 'K2'), 'K2');
  assert.equal(n.records.at(-1)!.version, 2);
});
test('what leaks', () => {
  const s = create();
  assert.equal(readable(s, 'db', 1).length, 0);
  assert.ok(readable(s, 'db+dek', 1).every((r) => r.key === 'K1'));
  assert.ok(readable(s, 'db+dek', 1).length > 0);
  assert.equal(readable(s, 'db+master', 1).length, s.records.length);
  assert.equal(readable(rotateData(s, 'K1'), 'db+dek', 1).length, 0);
});
