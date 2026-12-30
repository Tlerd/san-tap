import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { apply, bisectDone, bisectStep, BISECT_N, hasFix, initBisect, initRepo, reachable, tagCommit, uncommitted, type GitKind, type Op, type Repo } from './git.ts';

const run = (kind: GitKind, ...ops: Op[]): Repo => ops.reduce((r, op) => apply(r, op, kind), initRepo(kind));

describe('git thu nhỏ', () => {
  it('merge tạo commit hai cha, giữ thay đổi của cả hai bên', () => {
    const r = run('graph', { type: 'merge' });
    const m = r.commits.find((x) => x.id === r.main)!;
    assert.deepEqual(m.parents, ['C', 'F']);
    assert.deepEqual(m.files, [3, 2, 2]);
  });
  it('hai bên đổi cùng file thì conflict, gỡ xong mới có merge commit', () => {
    let r = run('graph', { type: 'edit', file: 1 }, { type: 'add' }, { type: 'commit' }, { type: 'merge' });
    assert.deepEqual(r.conflict, [1]);
    r = apply(r, { type: 'resolve' });
    assert.equal(r.conflict, null);
    assert.equal(r.commits.find((x) => x.id === r.main)!.parents.length, 2);
  });
  it('rebase chép commit mới, commit cũ mồ côi, reflog cứu được', () => {
    let r = run('graph', { type: 'rebase' });
    assert.equal(r.side, "F'");
    assert.ok(!reachable(r).has('F'));
    r = apply(r, { type: 'rescue' });
    assert.equal(r.side, 'F');
    assert.ok(reachable(r).has('F'));
  });
  it('reset --hard đè việc chưa commit, revert thì không mất commit nào', () => {
    const dirty = run('graph', { type: 'edit', file: 0 }, { type: 'reset' });
    assert.equal(uncommitted(dirty), 0);
    assert.equal(dirty.tone, 'red');
    const rev = run('graph', { type: 'revert' });
    assert.ok(reachable(rev).has('C'));
    assert.deepEqual(rev.commits.at(-1)!.files, [2, 1, 1]);
  });
  it('phát hành từ main trước khi gộp hotfix thì lỗi quay lại', () => {
    let r = run('hotfix', { type: 'branch' }, { type: 'fix' }, { type: 'deploy' });
    assert.ok(hasFix(r, tagCommit(r, r.live)));
    r = apply(apply(r, { type: 'tag' }, 'hotfix'), { type: 'deploy' }, 'hotfix');
    assert.ok(!hasFix(r, tagCommit(r, r.live)));
    r = apply(apply(r, { type: 'merge' }, 'hotfix'), { type: 'resolve' }, 'hotfix');
    r = apply(apply(r, { type: 'tag' }, 'hotfix'), { type: 'deploy' }, 'hotfix');
    assert.ok(hasFix(r, tagCommit(r, r.live)));
  });
  it('bisect tìm đúng commit gây lỗi trong tối đa 3 lần thử', () => {
    for (let culprit = 1; culprit < BISECT_N; culprit++) {
      let b = initBisect(culprit);
      while (!bisectDone(b)) b = bisectStep(b);
      assert.equal(b.hi, culprit);
      assert.ok(b.tests <= 3);
    }
  });
});
