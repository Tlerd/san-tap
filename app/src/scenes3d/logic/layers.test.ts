import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { redo } from './browser.ts';
import { EVENTS, LAYERS, send, type Guard } from './defense.ts';

describe('trình duyệt vẽ lại', () => {
  it('đổi gì thì làm lại từ tầng đó trở đi', () => {
    assert.deepEqual(redo('width'), ['layout', 'paint', 'composite']);
    assert.deepEqual(redo('color'), ['paint', 'composite']);
    assert.deepEqual(redo('transform'), ['composite']);
    assert.deepEqual(redo('text'), ['dom', 'layout', 'paint', 'composite']);
    assert.deepEqual(redo('none'), []);
  });
});

describe('phòng thủ nhiều lớp', () => {
  const all = new Set<Guard>(LAYERS);
  const without = (...off: Guard[]) => new Set<Guard>(LAYERS.filter((l) => !off.includes(l)));

  it('bật đủ lớp thì sự kiện nào cũng có lớp xử lý', () => {
    assert.deepEqual(EVENTS.map((e) => send(e, all)), [
      { kind: 'stopped', at: 'edge' },
      { kind: 'stopped', at: 'tls' },
      { kind: 'stopped', at: 'authn' },
      { kind: 'stopped', at: 'authz' },
      { kind: 'stopped', at: 'input' },
      { kind: 'stopped', at: 'rights' },
      { kind: 'restored', at: 'backup' },
    ]);
  });
  it('tắt đúng lớp đó thì lọt qua', () => {
    for (const [e, l] of [['flood', 'edge'], ['sniff', 'tls'], ['stolen', 'authn'], ['others', 'authz'], ['drop', 'rights'], ['lost', 'backup']] as const) assert.deepEqual(send(e, without(l)), { kind: 'through' }, e);
  });
  it('đầu vào xấu còn lớp thứ hai là truy vấn có tham số', () => {
    assert.deepEqual(send('hostile', without('input')), { kind: 'stopped', at: 'params' });
    assert.deepEqual(send('hostile', without('input', 'params')), { kind: 'through' });
    assert.deepEqual(send('hostile', without('params')), { kind: 'stopped', at: 'input' });
  });
});
