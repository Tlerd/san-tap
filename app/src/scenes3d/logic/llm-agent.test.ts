import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { callOutcome, codeBlocks, holeLeft, modelCalls, passes, score, sentTokens, settledTools, startTools, stepCode, stepTools, waiting, type Tools } from './llm-agent.ts';

const runAll = (t: Tools) => {
  for (let i = 0; i < 20 && !settledTools(t); i++) t = stepTools(t);
  return t;
};

describe('llm-agent', () => {
  it('bị cắt mà không kiểm stop_reason thì đặt sai', () => {
    assert.equal(callOutcome({ turns: 1, short: true, check: false }), 'wrong');
    assert.equal(callOutcome({ turns: 1, short: true, check: true }), 'rejected');
    assert.equal(sentTokens(3), 3400);
  });
  it('vòng công cụ dừng chờ duyệt', () => {
    const t = runAll(startTools());
    assert.ok(waiting(t));
    assert.equal(t.refunds, 0);
  });
  it('cổng chậm mà công cụ không idempotent thì hoàn hai lần', () => {
    const bad = runAll({ ...runAll(startTools()), approved: true });
    assert.equal(bad.refunds, 2);
    assert.equal(runAll(startTools({ gate: false, idem: true })).refunds, 1);
    assert.equal(runAll(startTools({ gate: false, slow: false })).refunds, 1);
    assert.ok(modelCalls(bad) >= 3);
  });
  it('chấm kết quả bắt được lỗi mà chấm câu chữ bỏ lọt', () => {
    assert.equal(score({ fresh: true, byResult: false, ran: 10 }), 10);
    assert.equal(score({ fresh: true, byResult: true, ran: 10 }), 7);
    assert.equal(score({ fresh: false, byResult: true, ran: 10 }), 9);
    assert.ok(!passes(2, { fresh: true, byResult: true }));
  });
  it('subagent giữ cửa sổ gọn, ca phải bị từ chối vá được lỗ', () => {
    const end = (sub: boolean) => {
      let c = { at: 0, sub, denyTest: true };
      for (let i = 0; i < 10; i++) c = stepCode(c);
      return codeBlocks(c);
    };
    assert.equal(end(false).compacted, true);
    assert.equal(end(true).compacted, false);
    assert.equal(holeLeft({ at: 6, sub: false, denyTest: false }), true);
  });
});
