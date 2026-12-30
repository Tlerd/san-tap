import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { events, init, isSettled, statusOf, step, visualOf } from './crypto-keys.ts';

const runToEnd = (props: Record<string, unknown>) => {
  let s = init(props);
  const total = events(s).length;
  for (let i = 0; i < total; i++) s = step(s);
  return s;
};

describe('crypto-keys logic', () => {
  it('hash bị giả mạo khi kẻ gian sửa nội dung, còn HMAC và AES-GCM và chữ ký đều chặn được', () => {
    const h = runToEnd({ mode: 'crypto', primitive: 'hash', tamper: true });
    assert.equal(statusOf(h).tone, 'red');
    assert.equal(visualOf(h).exposedCount, 1);

    for (const primitive of ['hmac', 'aead', 'sign'] as const) {
      const safe = runToEnd({ mode: 'crypto', primitive, tamper: true });
      assert.equal(statusOf(safe).tone, 'court');
      assert.equal(visualOf(safe).exposedCount, 0);
    }
  });

  it('kho khóa đặt cạnh database thì lộ cả 4 bản ghi, tách KMS thì 0 bản ghi bị lộ', () => {
    const bad = runToEnd({ mode: 'vault', vaultAction: 'breach', keyPlace: 'with-db' });
    assert.equal(visualOf(bad).exposedCount, 4);
    assert.equal(statusOf(bad).tone, 'red');

    const safe = runToEnd({ mode: 'vault', vaultAction: 'breach', keyPlace: 'kms' });
    assert.equal(visualOf(safe).exposedCount, 0);
    assert.equal(statusOf(safe).tone, 'court');
  });

  it('xoay khóa có giai đoạn sống chung không làm lỗi, xóa ngay thì lỗi', () => {
    const smooth = runToEnd({ mode: 'vault', vaultAction: 'rotate', overlap: true });
    assert.equal(statusOf(smooth).tone, 'court');
    assert.equal(visualOf(smooth).rewrapCount, 2);

    const abrupt = runToEnd({ mode: 'vault', vaultAction: 'rotate', overlap: false });
    assert.equal(statusOf(abrupt).tone, 'red');
  });

  it('sổ xóa giữ được lời hứa xóa sau khi khôi phục backup', () => {
    const bad = runToEnd({ mode: 'privacy', erasureMethod: 'soft-delete', restoreBackup: true });
    assert.equal(statusOf(bad).tone, 'red');

    const good = runToEnd({ mode: 'privacy', erasureMethod: 'erasure-log', restoreBackup: true });
    assert.equal(statusOf(good).tone, 'court');
    assert.equal(visualOf(good).showErasureLog, true);
  });

  it('chỉ kiểm Content-Type để lọt san.html, đủ lớp thì chặn ngay ở magic bytes', () => {
    const xss = runToEnd({ mode: 'upload', uploadDefense: 'extension-only', fileKind: 'polyglot-html' });
    assert.equal(statusOf(xss).tone, 'red');

    const blocked = runToEnd({ mode: 'upload', uploadDefense: 'full-pipeline', fileKind: 'polyglot-html' });
    assert.equal(statusOf(blocked).tone, 'court');
    assert.equal(visualOf(blocked).scannerActive, true);
  });

  it('chạy hết bước thì dừng ở settled và bấm bước tiếp sẽ quay về 0', () => {
    const done = runToEnd({ mode: 'crypto', primitive: 'hmac' });
    assert.equal(isSettled(done), true);
    assert.equal(step(done).pos, 0);
  });
});
