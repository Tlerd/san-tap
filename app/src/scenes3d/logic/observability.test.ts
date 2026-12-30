import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { act, alertOf, burnRate, goneLines, logOutcome, seriesCount, spans, startIncident, totalMs } from './observability.ts';

describe('observability', () => {
  it('burn rate và ba tầng cảnh báo', () => {
    assert.equal(burnRate(1.44), 14.4);
    assert.equal(alertOf(burnRate(1.5)), 'page-fast');
    assert.equal(alertOf(burnRate(0.8)), 'page-slow');
    assert.equal(alertOf(burnRate(0.3)), 'ticket');
    assert.equal(alertOf(burnRate(0.05)), 'none');
  });
  it('trace chỉ ra chỗ chậm, mất context thì thiếu span thanh toán', () => {
    assert.equal(totalMs('pool'), 5 + 3000 + 190 + 120);
    assert.equal(spans('none', false)[3].own, false);
  });
  it('nhãn user_id làm nổ số chuỗi', () => {
    assert.equal(seriesCount(false), 4800);
    assert.equal(seriesCount(true), 48_000_000);
  });
  it('chuỗi băm bắt được xóa giữa, không bắt được cắt đuôi', () => {
    assert.equal(logOutcome({ ship: false, chain: true, tamper: 'middle' }), 'detected');
    assert.equal(logOutcome({ ship: false, chain: true, tamper: 'tail' }), 'hidden');
    assert.equal(logOutcome({ ship: false, chain: false, tamper: 'middle' }), 'hidden');
    assert.equal(logOutcome({ ship: true, chain: false, tamper: 'tail' }), 'blocked');
    assert.deepEqual(goneLines({ ship: true, chain: false, tamper: 'tail' }), []);
  });
  it('khóa key sớm thì mất ít, phá trước khi chụp thì hỏng bằng chứng', () => {
    const good = act(act(startIncident(), 'snapshot'), 'lock');
    assert.equal(good.lost, 24);
    assert.equal(good.damaged, false);
    assert.equal(act(good, 'wait').lost, 24);
    const bad = act(act(startIncident(), 'restart'), 'lock');
    assert.equal(bad.damaged, true);
    assert.equal(bad.lost, 30);
  });
});
