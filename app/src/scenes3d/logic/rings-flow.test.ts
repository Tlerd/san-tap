import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ringEdges } from './rings-flow.ts';

describe('rings-flow', () => {
  it('trạng thái sạch chưa đổi DB chỉ có các cạnh hợp lệ', () => {
    const edges = ringEdges(false, false);
    assert.equal(edges.filter((e) => e.kind === 'violate').length, 0);
    assert.equal(edges.filter((e) => e.kind === 'impact').length, 0);
    assert.equal(edges.filter((e) => e.kind === 'clean').length, 5);
  });

  it('đổi DB khi sạch chỉ lan một bước duy nhất từ db sang repo-impl', () => {
    const impact = ringEdges(false, true).filter((e) => e.kind === 'impact');
    assert.deepEqual(impact, [{ from: 'db', to: 'repo-impl', kind: 'impact' }]);
  });

  it('vi phạm luật và đổi DB thì thay đổi lan từ db vào booking rồi ra toàn bộ use case và handler', () => {
    const edges = ringEdges(true, true);
    const violate = edges.filter((e) => e.kind === 'violate');
    assert.deepEqual(violate, [{ from: 'booking', to: 'db', kind: 'violate' }]);

    const impactTargets = new Set(edges.filter((e) => e.kind === 'impact').map((e) => e.to));
    for (const id of ['repo-impl', 'booking', 'book-court', 'repo-port', 'http-handler']) {
      assert.ok(impactTargets.has(id), `thiếu luồng lan tới ${id}`);
    }
  });
});
