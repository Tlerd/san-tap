import assert from 'node:assert/strict';
import { test } from 'node:test';
import { block, contains, ip, overlaps, text } from './cidr-subnet.logic.ts';

test('network, broadcast and host counts', () => {
  const b = block(ip(10, 0, 5, 77), 24);
  assert.equal(text(b.first), '10.0.5.0');
  assert.equal(text(b.last), '10.0.5.255');
  assert.deepEqual([b.size, b.classic, b.cloud], [256, 254, 251]);
  assert.equal(block(ip(10, 0, 0, 0), 28).cloud, 11);
  assert.equal(block(ip(10, 0, 130, 9), 17).first, ip(10, 0, 128, 0));
});
test('high addresses stay unsigned', () => {
  assert.equal(text(block(ip(192, 168, 1, 1), 16).last), '192.168.255.255');
});
test('membership and overlap', () => {
  const a = block(ip(10, 0, 0, 0), 20);
  assert.ok(contains(a, ip(10, 0, 15, 255)));
  assert.ok(!contains(a, ip(10, 0, 16, 0)));
  assert.ok(overlaps(a, block(ip(10, 0, 8, 0), 24)));
  assert.ok(!overlaps(a, block(ip(10, 0, 16, 0), 20)));
});
