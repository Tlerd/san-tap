import test from 'node:test';
import assert from 'node:assert/strict';
import { CASES, apiSettled, apiStep, frames, type ApiMode, type ApiState } from './api-contract.ts';

test('mọi tình huống đều có khung và chạy tới cuối', () => {
  for (const mode of Object.keys(CASES) as ApiMode[])
    for (const c of CASES[mode]) {
      let s: ApiState = { mode, case: c.id, i: 0 };
      const n = frames(s).length;
      assert.ok(n >= 2, `${mode}/${c.id}`);
      for (let k = 0; k < n + 3; k++) s = apiStep(s);
      assert.equal(s.i, n);
      assert.ok(apiSettled(s));
      for (const fr of frames(s)) assert.ok(!fr.text.includes('—'));
    }
});

test('khoá idempotency chỉ trừ một lần, tình huống lạ rơi về mặc định', () => {
  const charges = (c: string) => frames({ mode: 'idem', case: c, i: 0 }).filter((f) => f.to === 'gateway').length;
  assert.equal(charges('none'), 2);
  assert.equal(charges('key'), 1);
  assert.deepEqual(frames({ mode: 'rest', case: 'xx', i: 0 }), frames({ mode: 'rest', case: 'ok', i: 0 }));
});
