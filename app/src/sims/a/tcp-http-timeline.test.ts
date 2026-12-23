/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import { timeline } from './tcp-http-timeline.logic.ts';

const base = { rtt: 100, server: 20, keepAlive: true, http2: false, requests: 6 };

test('một request: DNS, TCP, TLS, HTTP là 4 RTT cộng thời gian server', () => {
  const r = timeline({ ...base, requests: 1 });
  assert.equal(r.total, 420);
  assert.equal(r.roundTrips, 4);
});

test('keep-alive, không keep-alive, HTTP/2', () => {
  assert.equal(timeline(base).total, 300 + 6 * 120);
  assert.equal(timeline({ ...base, keepAlive: false }).total, 100 + 6 * 320);
  assert.equal(timeline({ ...base, keepAlive: false }).connections, 6);
  assert.equal(timeline({ ...base, http2: true }).total, 420);
  // HTTP/2 luôn giữ kết nối, dù công tắc keep-alive tắt
  assert.equal(timeline({ ...base, http2: true, keepAlive: false }).connections, 1);
});

test('các thông điệp theo đúng thứ tự thời gian', () => {
  const { msgs, total } = timeline(base);
  for (let i = 1; i < msgs.length; i++) assert.ok(msgs[i].at >= msgs[i - 1].at);
  assert.equal(msgs.at(-1)!.arrive, total);
});
