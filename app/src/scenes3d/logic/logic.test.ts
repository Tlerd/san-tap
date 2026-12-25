import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { textOf } from '../content.ts';
import * as lbm from './balancer.ts';
import * as cloud from './cloud.ts';
import { speedup, wallMs } from './cpu.ts';
import * as raft from './election.ts';
import * as ring from './hashring.ts';
import * as k8s from './k8s.ts';
import * as mem from './memory.ts';
import * as net from './net.ts';
import { affected, modules, violations } from './rings.ts';
import { litWindows } from './tower.ts';
import * as vm from './vm.ts';

const times = <T>(n: number, f: (s: T) => T, s: T): T => {
  for (let i = 0; i < n; i++) s = f(s);
  return s;
};

describe('hash ring', () => {
  const keys = Array.from({ length: 2000 }, (_, i) => `san-${i}`);
  const A = ['A', 'B', 'C', 'D'];
  it('modulo chuyển phần lớn khoá, ring chuyển khoảng 1/n', () => {
    const more = [...A, 'E'];
    const mod = ring.movedKeys(ring.assign('modulo', A, 1, keys), ring.assign('modulo', more, 1, keys)).length / keys.length;
    const con = ring.movedKeys(ring.assign('ring', A, 100, keys), ring.assign('ring', more, 100, keys)).length / keys.length;
    assert.ok(mod > 0.7, `modulo ${mod}`);
    assert.ok(con > 0.1 && con < 0.3, `ring ${con}`);
  });
  it('thêm node: khoá chỉ chuyển sang node mới. Bớt node: chỉ khoá của node đó chuyển', () => {
    const a = ring.assign('ring', A, 20, keys);
    const b = ring.assign('ring', [...A, 'E'], 20, keys);
    for (const i of ring.movedKeys(a, b)) assert.equal(b[i], 'E');
    const c = ring.assign('ring', ['A', 'C', 'D'], 20, keys);
    for (const i of ring.movedKeys(a, c)) assert.equal(a[i], 'B');
  });
  it('nhiều node ảo thì tải đều hơn', () => {
    const spread = (v: number) => {
      const l = Object.values(ring.loads(A, ring.assign('ring', A, v, keys)));
      return Math.max(...l) / (keys.length / A.length);
    };
    assert.ok(spread(200) < spread(1));
    assert.ok(spread(200) < 1.3);
  });
  it('quay vòng và danh sách rỗng', () => {
    assert.equal(ring.ringOwner([], 'x'), null);
    assert.equal(ring.ringOwner([{ node: 'A', pos: 0 }], 'x'), 'A');
  });
});

describe('raft', () => {
  it('leader chết thì có leader mới, term cao hơn, sau khi quá bán phiếu', () => {
    const s = times(15, raft.step, raft.setAlive(raft.initRaft(), 0, false));
    const l = raft.leaders(s);
    assert.equal(l.length, 1);
    assert.ok(l[0].term > 1 && l[0].id !== 0);
  });
  it('phía 2 node không commit, phía 3 node commit, nối lại thì leader cũ lùi và log hội tụ', () => {
    let s = raft.cut(raft.initRaft());
    s = raft.propose(s, 0);
    s = times(14, raft.step, s);
    assert.equal(s.nodes[0].role, 'leader');
    assert.equal(s.nodes[0].commit, 1);
    assert.equal(s.nodes[0].log.length, 2);
    const fresh = raft.mainLeader(s)!;
    assert.notEqual(fresh.id, 0);
    s = times(2, raft.step, raft.propose(s, fresh.id));
    assert.equal(s.nodes[fresh.id].commit, 2);
    const kept = s.nodes[fresh.id].log[1].cmd;
    s = times(12, raft.step, raft.heal(s));
    assert.equal(raft.leaders(s).length, 1);
    for (const n of s.nodes) {
      assert.equal(n.log[1].cmd, kept);
      assert.equal(n.commit, s.nodes[0].commit);
    }
  });
  it('chỉ 2 node sống thì không ai làm leader mới', () => {
    let s = raft.initRaft();
    for (const id of [0, 1, 2]) s = raft.setAlive(s, id, false);
    s = times(40, raft.step, s);
    assert.equal(raft.leaders(s).length, 0);
  });
  it('an toàn với sự cố ngẫu nhiên: mỗi term tối đa một leader, mục đã commit không mất', () => {
    let x = 12345;
    const rnd = (n: number) => (x = (Math.imul(x, 1103515245) + 12345) >>> 0) % 65536 % n;
    for (let run = 0; run < 60; run++) {
      let s = raft.initRaft();
      const byTerm = new Map<number, number>([[1, 0]]);
      const committed: string[] = [];
      for (let i = 0; i < 150; i++) {
        const a = rnd(14);
        const l = raft.leaders(s);
        if (a === 0) s = raft.setAlive(s, rnd(5), false);
        else if (a === 1 || a === 2) {
          const dead = s.nodes.find((n) => !n.alive);
          if (dead) s = raft.setAlive(s, dead.id, true);
        } else if (a === 3) s = raft.cut(s);
        else if (a === 4) s = raft.heal(s);
        else if (a < 8 && l.length) s = raft.propose(s, l[rnd(l.length)].id);
        s = raft.step(s);
        for (const n of raft.leaders(s)) {
          assert.equal(byTerm.get(n.term) ?? n.id, n.id, 'hai leader cùng term');
          byTerm.set(n.term, n.id);
        }
        for (const n of s.nodes)
          for (let k = 0; k < n.commit; k++) {
            committed[k] ??= n.log[k].cmd;
            assert.equal(n.log[k].cmd, committed[k], 'mục đã commit bị đổi');
          }
      }
    }
  });
});

describe('k8s', () => {
  const run = (c: k8s.Cluster, max = 30) => {
    for (let i = 0; i < max && !(i > 0 && k8s.settled(c)); i++) c = k8s.reconcile(c);
    return c;
  };
  it('giết pod thì được bù bằng pod mới', () => {
    const c = run(k8s.killPod(k8s.initCluster(3), 2));
    assert.equal(k8s.readyPods(c).length, 3);
    assert.ok(!c.pods.some((p) => p.id === 2));
    assert.equal(c.errors, 0);
  });
  it('tăng và giảm replicas đều tới đúng số', () => {
    let c = run(k8s.setReplicas(k8s.initCluster(3), 9));
    assert.equal(k8s.readyPods(c).length, 9);
    for (const n of c.nodes) assert.equal(k8s.podsOn(c, n.id).length, 3);
    c = run(k8s.setReplicas(c, 1));
    assert.equal(c.pods.length, 1);
  });
  it('mất node: có lỗi trước khi phát hiện, rồi pod chuyển sang node khác', () => {
    const c = run(k8s.setNode(k8s.initCluster(3), 1, false));
    assert.ok(c.errors > 0);
    assert.equal(k8s.readyPods(c).length, 3);
    assert.ok(k8s.readyPods(c).every((p) => p.node !== 1));
  });
  it('9 pod, còn 2 node 8 chỗ: một pod nằm chờ, node về thì chạy', () => {
    let c = run(k8s.setNode(run(k8s.setReplicas(k8s.initCluster(3), 9)), 0, false));
    assert.equal(c.pods.filter((p) => p.phase === 'Pending').length, 1);
    assert.equal(k8s.readyPods(c).length, 8);
    c = run(k8s.setNode(c, 0, true));
    assert.equal(k8s.readyPods(c).length, 9);
    assert.equal(c.pods.length, 9);
  });
  it('mất cả ba node rồi bật lại vẫn về đủ', () => {
    let c = k8s.initCluster(4);
    for (const i of [0, 1, 2]) c = k8s.setNode(c, i, false);
    c = run(c);
    assert.equal(k8s.readyPods(c).length, 0);
    for (const i of [0, 1, 2]) c = k8s.setNode(c, i, true);
    c = run(c);
    assert.equal(k8s.readyPods(c).length, 4);
  });
});

describe('load balancer', () => {
  it('một server chậm: least conn chờ ít hơn round robin', () => {
    const base = lbm.patchServer(lbm.initLB(3, 2), 0, { slow: true });
    const rr = times(120, lbm.step, base);
    const lc = times(120, lbm.step, { ...base, algo: 'least' as const });
    assert.ok(lc.errors < rr.errors, `${lc.errors} < ${rr.errors}`);
    assert.ok(lbm.waiting(lc) < lbm.waiting(rr));
  });
  it('server chết: có health check thì lỗi dừng, không có thì lỗi mãi', () => {
    const dead = lbm.patchServer(lbm.initLB(3, 2), 1, { alive: false });
    const on = times(100, lbm.step, dead);
    const off = times(100, lbm.step, lbm.setHealth(dead, false));
    assert.ok(on.errors > 0 && on.errors <= 3, String(on.errors));
    assert.ok(off.errors > 40, String(off.errors));
  });
  it('không mất request: vào = xong + lỗi + đang chờ', () => {
    const s = times(77, lbm.step, lbm.initLB(2, 3));
    assert.equal(s.seq - 1, s.served + s.errors + lbm.waiting(s));
  });
});

describe('bộ nhớ', () => {
  it('đọc tuần tự trượt 1/8, ngẫu nhiên trượt nhiều hơn hẳn', () => {
    const go = (r: boolean) => times(64, mem.readNext, mem.initRun(r));
    const seq = go(false);
    const rnd = go(true);
    assert.deepEqual([seq.hits, seq.misses], [56, 8]);
    assert.ok(rnd.misses > 30, String(rnd.misses));
    assert.deepEqual([...rnd.order].sort((a, b) => a - b), seq.order);
  });
  it('đổi sang thời gian người', () => {
    assert.equal(mem.humanTime(1), '1 giây');
    assert.equal(mem.humanTime(100), '1,7 phút');
    assert.equal(mem.humanTime(100_000), '1,2 ngày');
    assert.match(mem.humanTime(150_000_000), /4,8 năm/);
    for (let i = 1; i < mem.LEVELS.length; i++) assert.ok(mem.LEVELS[i].ns > mem.LEVELS[i - 1].ns && mem.travelMs(mem.LEVELS[i].ns) >= mem.travelMs(mem.LEVELS[i - 1].ns));
  });
});

describe('các phần còn lại', () => {
  it('mạng: keep-alive bỏ DNS, TCP, TLS từ request thứ hai', () => {
    assert.equal(net.totalMs(net.phases('sg', false)), 20 + 40 * 3 + 15);
    assert.equal(net.totalMs(net.phases('sg', true)), 55);
    assert.equal(net.sequenceMs('us', true, 3), 635 + 2 * 215);
    assert.equal(net.sequenceMs('us', false, 3), 635 * 3);
  });
  it('vòng phụ thuộc: đổi database chỉ chạm adapter, vi phạm thì lan vào lõi', () => {
    assert.deepEqual(affected(modules(false), 'db'), ['repo-impl', 'db']);
    assert.equal(violations(modules(false)).length, 0);
    assert.deepEqual(violations(modules(true)), [{ from: 'booking', to: 'db' }]);
    const bad = affected(modules(true), 'db');
    for (const id of ['booking', 'book-court', 'repo-port', 'http-handler', 'repo-impl']) assert.ok(bad.includes(id), id);
  });
  it('máy ảo và container', () => {
    assert.equal(vm.ramOf('vm', 4), 8);
    assert.equal(vm.ramOf('ct', 4), 2);
    assert.equal(vm.kernels('vm', 3), 4);
    assert.equal(vm.kernels('ct', 3), 1);
    assert.ok(vm.maxFit('vm') < vm.maxFit('ct'));
  });
  it('cloud: 1 zone chết hẳn, 3 zone vẫn đủ', () => {
    assert.equal(cloud.serving(1, 0).pctCapacity, 0);
    assert.equal(cloud.serving(1, 1).up, true);
    assert.deepEqual([0, 1, 2].map((z) => cloud.serving(3, z).up), [true, true, true]);
    const v = cloud.totals(cloud.simulate('vm', 5));
    const s = cloud.totals(cloud.simulate('serverless'));
    assert.ok(v.idle > 0 && v.dropped > 0 && v.cold === 0);
    assert.ok(s.idle === 0 && s.dropped === 0 && s.cold > 0 && s.paid < v.paid);
  });
  it('nhân CPU: việc tính nhanh theo nhân, việc chờ thì gần như không', () => {
    assert.equal(wallMs('cpu', 1), 800);
    assert.equal(speedup('cpu', 4), 4);
    assert.ok(speedup('io', 4) < 1.4);
  });
  it('cửa sổ sáng', () => {
    assert.deepEqual([0, 1, 50, 99, 100, NaN].map((p) => litWindows(p, 10)), [0, 1, 5, 9, 10, 0]);
  });
});

describe('tower', () => {
  it('mỗi chặng học một tầng, đúng thứ tự giáo trình', () => {
    const file = new URL('../../../../content/tracks.json', import.meta.url);
    const { tracks } = JSON.parse(readFileSync(file, 'utf8')) as { tracks: { id: string; title: string }[] };
    assert.deepEqual(textOf('tower')!.parts.map((p) => [p.id, p.name]), tracks.map((t) => [t.id, t.title]));
  });
});
