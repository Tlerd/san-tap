import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { journeyFlowProfile } from './request-flow.ts';

describe('request-flow', () => {
  it('server càng xa thì tốc độ xung qua cáp biển càng chậm', () => {
    const vn = journeyFlowProfile('vn', true, 1);
    const sg = journeyFlowProfile('sg', true, 1);
    const us = journeyFlowProfile('us', true, 1);
    assert.ok(vn.subsea.speed > sg.subsea.speed);
    assert.ok(sg.subsea.speed > us.subsea.speed);
  });

  it('keep-alive từ request thứ hai tắt tuyến DNS và tô xanh tuyến cáp biển', () => {
    const first = journeyFlowProfile('sg', true, 1);
    assert.equal(first.dns.on, true);
    assert.equal(first.subsea.color, 'mark');

    const secondKeep = journeyFlowProfile('sg', true, 2);
    assert.equal(secondKeep.dns.on, false);
    assert.equal(secondKeep.subsea.color, 'court');

    const secondNoKeep = journeyFlowProfile('sg', false, 2);
    assert.equal(secondNoKeep.dns.on, true);
    assert.equal(secondNoKeep.subsea.color, 'red');
  });
});
