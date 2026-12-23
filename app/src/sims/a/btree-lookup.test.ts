/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import { CLAUSES, buildTree, cost, indexLevels, indexUse, insertWrites, search, type Node } from './btree-lookup.logic.ts';

test('số trang đọc ở các mốc', () => {
  assert.deepEqual(cost(10), { scan: 1, index: 2 });
  assert.deepEqual(cost(10_000_000), { scan: 100_000, index: 5 });
  assert.equal(indexLevels(200), 1);
  assert.equal(indexLevels(201), 2);
  assert.equal(indexLevels(40_000), 2);
  assert.equal(indexLevels(40_001), 3);
  assert.equal(insertWrites(2), 3);
});

test('tìm đúng mọi khóa có, không tìm ra khóa vắng', () => {
  for (let n = 1; n <= 30; n++) {
    const keys = Array.from({ length: n }, (_, i) => (i + 1) * 2);
    const root = buildTree(keys);
    const check = (x: Node) => {
      if (x.children.length) assert.equal(x.children.length, x.keys.length + 1);
      if (x.children.length) assert.ok(x.children.length >= 2);
      x.children.forEach(check);
    };
    check(root);
    for (let t = 1; t <= n * 2 + 1; t++) {
      const r = search(root, t);
      assert.equal(r.found, t % 2 === 0 && t <= n * 2, `n=${n} t=${t}`);
      assert.equal(r.path.length, root.level + 1);
    }
  }
});

test('tiền tố bên trái', () => {
  assert.deepEqual(CLAUSES.map((c) => indexUse(c).use), ['cot-dau', 'ca-hai', 'ca-hai', 'cot-dau', 'khong', 'khong']);
});
