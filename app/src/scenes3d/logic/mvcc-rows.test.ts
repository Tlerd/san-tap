import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { frames, init, step, type Level, type Scenario } from './mvcc-rows.ts';

const end = (sc: Scenario, level: Level, lock = false) => frames(sc, level, lock).at(-1)!;
const live = (sc: Scenario, level: Level, lock = false) => end(sc, level, lock).versions.filter((v) => v.state === 'live').map((v) => v.text);

describe('mvcc rows', () => {
  it('lost update chỉ xảy ra ở Read Committed không khoá', () => {
    assert.deepEqual(live('lost', 'rc'), ['còn 4 chỗ']);
    for (const [l, k] of [['rr', false], ['ser', false], ['rc', true], ['rr', true]] as const) assert.deepEqual(live('lost', l, k), ['còn 3 chỗ']);
  });
  it('write skew lọt qua Repeatable Read, bị chặn bởi Serializable hoặc khoá', () => {
    for (const l of ['rc', 'rr'] as const) assert.deepEqual(live('skew', l), ['Lan: nghỉ', 'Minh: nghỉ']);
    for (const [l, k] of [['ser', false], ['rc', true], ['rr', true]] as const) assert.ok(live('skew', l, k).includes('Minh: đang trực'));
  });
  it('đọc lại thấy giá mới chỉ ở Read Committed', () => {
    const last = (l: Level) => frames('read', l, false).find((f) => f.a.note.startsWith('lần 2'))!.a.note;
    assert.equal(last('rc'), 'lần 2: 250.000');
    assert.equal(last('rr'), 'lần 2: 200.000');
  });
  it('đặt trùng: khoá sân đủ ở Read Committed, không đủ ở Repeatable Read', () => {
    assert.equal(live('double', 'rc').length, 2);
    assert.equal(live('double', 'rc', true).length, 1);
    assert.equal(live('double', 'rr', true).length, 2);
    assert.equal(live('double', 'ser').length, 1);
    assert.equal(live('double', 'ser', true).length, 1);
  });
  it('lock_timeout làm hàng SELECT được giải phóng trước khi báo cáo xong', () => {
    const f = frames('alter', 'rc', true);
    assert.ok(f.findIndex((x) => x.queue === 0 && x.b.status === 'abort') < f.findIndex((x) => x.a.status === 'done'));
  });
  it('bước đi hết thì quay lại', () => {
    let s = init({ scenario: 'read' });
    for (let i = 0; i < frames('read', 'rc', false).length - 1; i++) s = step(s);
    assert.equal(step(s).pos, 0);
  });
});
