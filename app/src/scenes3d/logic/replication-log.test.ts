import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { bestReplica, capacity, causalOk, editCenter, editSite, lost, piling, readMine, settledLag, splitBrain, startFailover, startLag, startMulti, sync, tick, timeline, write } from './replication-log.ts';

describe('replication-log', () => {
  it('đọc ngay sau khi ghi có thể thấy dữ liệu cũ, read-your-writes thì không', () => {
    const w = write(startLag());
    assert.equal(readMine(w).read?.fresh, false);
    const r = readMine({ ...w, ryw: true });
    assert.deepEqual(r.read, { from: 'primary', fresh: true });
    let s = w;
    for (let i = 0; i < 10; i++) s = tick(s);
    assert.ok(settledLag(s));
  });
  it('sync thì replica-a có ngay', () => {
    const w = write({ ...startLag(), sync: true });
    assert.equal(w.a.replay, w.head);
  });
  it('failover: chọn máy nhận xa nhất, không chặn máy cũ thì hai primary', () => {
    const f = { ...startFailover(), dead: true };
    assert.equal(bestReplica(f), 'b');
    assert.equal(lost({ ...f, chosen: 'a' }), 3);
    assert.equal(lost({ ...f, chosen: 'b' }), 1);
    assert.ok(splitBrain({ ...f, chosen: 'b', oldBack: true }));
    assert.ok(!splitBrain({ ...f, chosen: 'b', oldBack: true, fenced: true }));
  });
  it('đồng hồ lệch đảo thứ tự, số Lamport thì không', () => {
    assert.ok(!causalOk(timeline(-1.8, 'clock')));
    assert.ok(causalOk(timeline(-0.3, 'clock')));
    assert.ok(causalOk(timeline(-1.8, 'lamport')));
  });
  it('người ghi sau thắng làm mất ghi chú, version vector thì trộn', () => {
    const base = { ...editCenter(editSite(startMulti())), linked: true };
    assert.equal(sync(base).result, 'lost-note');
    const m = sync({ ...base, vector: true });
    assert.deepEqual(m.site, { note: true, phone: true });
    assert.deepEqual(m.vs, { s: 1, t: 2 });
    assert.equal(sync({ ...base, linked: false }).result, 'offline');
    assert.equal(sync({ ...editSite(startMulti()), linked: true }).center.note, true);
  });
  it('dòng nóng: trần là số ngăn chia thời gian giữ khóa', () => {
    assert.equal(capacity({ hold: 50, buckets: 1, selling: true }), 20);
    assert.equal(capacity({ hold: 5, buckets: 4, selling: true }), 800);
    assert.equal(piling({ hold: 50, buckets: 1, selling: true }), 280);
    assert.equal(piling({ hold: 5, buckets: 4, selling: true }), 0);
  });
});
