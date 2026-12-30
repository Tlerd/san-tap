import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { initCluster, reconcile, setNode } from './k8s.ts';
import { signals } from './k8s-signals.ts';

describe('k8s signals', () => {
  it('node chết nhưng chưa bị phát hiện thì traffic vẫn đi vào đó', () => {
    let c = setNode(initCluster(3), 1, false);
    assert.deepEqual(signals(c)[1], { traffic: 'lost', heartbeat: false });
    c = reconcile(reconcile(c));
    assert.equal(signals(c)[1].traffic, 'off');
    assert.equal(signals(c)[0].traffic, 'ok');
  });
  it('node không có pod thì không có traffic', () => {
    assert.deepEqual(signals(initCluster(1)).map((s) => s.traffic), ['ok', 'off', 'off']);
  });
});
