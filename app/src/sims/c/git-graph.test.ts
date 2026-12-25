import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bisect, branch, commit, create, merge, reachable, rebase, reset, resetToReflog, switchTo, tip } from './git-graph.logic.ts';

const diverged = () => {
  let r = commit(branch(create()));
  r = commit(switchTo(r, 'feature'));
  return r; // main: c0-c1, feature: c0-c2
};

test('merge: fast-forward khi không phân nhánh, merge commit khi phân nhánh', () => {
  let r = commit(switchTo(branch(create()), 'feature'));
  const ff = merge(switchTo(r, 'main'), 'feature');
  assert.equal(tip(ff), 'c1');
  assert.equal(Object.keys(ff.commits).length, 2);
  r = merge(switchTo(diverged(), 'main'), 'feature');
  assert.deepEqual(r.commits[tip(r)].parents, ['c1', 'c2']);
});

test('rebase tạo commit mới, commit cũ còn trong reflog', () => {
  const r = rebase(diverged(), 'main');
  assert.equal(tip(r), "c2'");
  assert.deepEqual(r.commits["c2'"].parents, ['c1']);
  assert.deepEqual(r.commits.c2.parents, ['c0']);
  assert.ok(!reachable(r).has('c2'));
  assert.ok(r.reflog.some((e) => e.at === 'c2'));
});

test('reset rồi cứu lại từ reflog', () => {
  let r = commit(commit(create()));
  r = reset(r);
  assert.equal(tip(r), 'c1');
  assert.ok(!reachable(r).has('c2'));
  assert.equal(r.reflog[1].at, 'c2');
  r = resetToReflog(r, 1);
  assert.equal(tip(r), 'c2');
});

test('bisect tìm đúng commit lỗi trong tối đa log2 n lần', () => {
  for (let n = 1; n <= 130; n++)
    for (let bad = 1; bad <= n; bad++) {
      const checks = bisect(n, bad);
      assert.ok(checks.length <= Math.ceil(Math.log2(n)), `n=${n}`);
      let hi = n;
      for (const c of checks) if (c.bad) hi = c.mid;
      assert.equal(hi, bad);
    }
});
