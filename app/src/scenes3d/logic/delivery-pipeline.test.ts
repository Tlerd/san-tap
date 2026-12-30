import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { dockerLayers, init, isSettled, pipeSteps, statusOf, step, visualOf } from './delivery-pipeline.ts';

const run = (props: Record<string, unknown>) => {
  let s = init(props);
  const n = pipeSteps(s).length;
  for (let i = 0; i < n; i++) s = step(s);
  return s;
};

describe('delivery-pipeline logic', () => {
  it('đặt COPY go.mod trước COPY . . giảm số layer build lại khi sửa code, multi-stage thu nhỏ image', () => {
    const slow = dockerLayers(init({ mode: 'dockerfile', change: 'code', orderOptimized: false, multiStage: false }));
    const fast = dockerLayers(init({ mode: 'dockerfile', change: 'code', orderOptimized: true, multiStage: true }));
    assert.equal(slow.rebuilt, 3);
    assert.equal(fast.rebuilt, 2);
    assert.ok(fast.seconds < slow.seconds);
    assert.ok(fast.sizeMb < slow.sizeMb);
  });

  it('rollback hỏng khi đổi tên cột trực tiếp và an toàn khi dùng expand-contract', () => {
    const broken = run({ mode: 'cicd', strategy: 'rollback', expandContract: false });
    assert.equal(statusOf(broken).tone, 'red');
    assert.equal(visualOf(broken).dbTone, 'red');
    assert.equal(visualOf(broken).v1Tone, 'red');

    const safe = run({ mode: 'cicd', strategy: 'rollback', expandContract: true });
    assert.equal(statusOf(safe).tone, 'court');
    assert.equal(visualOf(safe).v1Tone, 'court');
  });

  it('chặn install script và kiểm attestation SLSA chặn image bị tráo', () => {
    const leaked = run({ mode: 'supply', threat: 'install-script', verifyAll: false });
    assert.equal(statusOf(leaked).tone, 'red');

    const safeInstall = run({ mode: 'supply', threat: 'install-script', verifyAll: true });
    assert.equal(statusOf(safeInstall).tone, 'court');

    const tampered = run({ mode: 'supply', threat: 'tampered-artifact', verifyAll: false });
    assert.equal(statusOf(tampered).tone, 'red');
    assert.equal(visualOf(tampered).v2Tone, 'red');

    const verified = run({ mode: 'supply', threat: 'tampered-artifact', verifyAll: true });
    assert.equal(statusOf(verified).tone, 'court');
  });

  it('Terraform đổi region xóa database nếu thiếu prevent_destroy, và bị chặn khi bật', () => {
    const wiped = run({ mode: 'terraform', tfChange: 'region-replace', preventDestroy: false });
    assert.equal(statusOf(wiped).tone, 'red');
    assert.equal(visualOf(wiped).dbTone, 'red');

    const saved = run({ mode: 'terraform', tfChange: 'region-replace', preventDestroy: true });
    assert.equal(statusOf(saved).tone, 'court');
    assert.equal(visualOf(saved).dbGuardVisible, true);
  });

  it('chạy hết bước đạt settled và bước tiếp quay về 0', () => {
    const done = run({ mode: 'terraform', tfChange: 'tier-inplace' });
    assert.equal(isSettled(done), true);
    assert.equal(step(done).pos, 0);
  });
});
