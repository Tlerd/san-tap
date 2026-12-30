import React from 'react';
import { Btn, Row } from '../ui';
import { Keyed, V, THREE, type Paint } from './engine';
import { MAJORITY, cut, heal, initRaft, isCut, leaders, mainLeader, propose, setAlive, step, type RaftState } from './logic/election';
import { defineScene } from './types';

const ringSpot = (i: number) => {
  const a = (i / 5) * Math.PI * 2;
  return { x: Math.sin(a) * 3.5, z: -Math.cos(a) * 3.4 + 0.1 };
};
function spots(s: RaftState) {
  if (!isCut(s)) return s.nodes.map((_, i) => ringSpot(i));
  const seen = [0, 0];
  return s.group.map((g) => {
    const k = seen[g]++;
    return g === 0 ? { x: -3.9, z: -2.4 + k * 4.1 } : [{ x: 3, z: -2.5 }, { x: 1.4, z: 1.6 }, { x: 4.4, z: 1.6 }][k];
  });
}

const find = (o: THREE.Object3D, name: string): THREE.Object3D => {
  let hit: THREE.Object3D | undefined;
  o.traverse((c) => {
    if (!hit && c.userData.name === name) hit = c;
  });
  if (!hit) throw new Error(`Thiếu node ${name} trong mô hình`);
  return hit;
};
const paintAll = (o: THREE.Object3D, m: THREE.Material) => o.traverse((c) => {
  if ((c as THREE.Mesh).isMesh) (c as THREE.Mesh).material = m;
});

export const scene = defineScene<RaftState>({
  model: 'leader-election',
  init: initRaft,
  build(e) {
    e.sheet(13, 10.5, { y: -0.01 });
    const must = (name: string) => {
      const o = e.node(name);
      if (!o) throw new Error(`Thiếu node ${name} trong mô hình`);
      return o;
    };
    const template = (name: string) => {
      const o = must(name);
      o.removeFromParent();
      return o;
    };
    const nodeTpl = template('node:tpl-node');
    const entryTpl = template('node:tpl-entry');
    const msgTpl = { heartbeat: template('node:msg-heartbeat'), 'vote-request': template('node:msg-ask'), vote: template('node:msg-vote') };
    const ringCables = Array.from({ length: 10 }, (_, i) => must(`trace:ring:${i}`));
    const cutCables = Array.from({ length: 4 }, (_, i) => must(`trace:cut:${i}`));
    const wall = must('node:wall');
    wall.userData.ghost = true;

    const parts: Record<string, THREE.Object3D> = {};
    const nodes = [0, 1, 2, 3, 4].map((i) => {
      const g = e.group({ ...ringSpot(i), part: `s${i}` });
      parts[`s${i}`] = g;
      const body = nodeTpl.clone(true);
      g.add(body);
      const log = new Keyed<{ i: number; k: number; done: boolean }>(e, (_, p) => {
        const m = entryTpl.clone(true);
        p.add(m);
        return m;
      }, e.group({ parent: g, z: 1.12, y: 0.1 }));
      return { g, base: find(body, 'node:base'), panel: find(body, 'node:panel'), leds: find(body, 'node:leds'), crown: find(body, 'node:crown'), flag: find(body, 'node:flag'), log };
    });
    const mail = e.group();
    mail.userData.ghost = true;
    let t = -1;
    const COLOR: Record<string, Paint> = { leader: 'ink', candidate: 'violet', follower: 'base3' };
    return {
      parts,
      view: e.narrow ? { az: 0, el: 48 } : { az: 0, el: 38 },
      minFocus: 3.6,
      // Khi mạng đứt, hai phía dạt ra xa hơn nên khung nhìn phải rộng ra.
      home: (s) => (isCut(s) ? new THREE.Box3(V(-5.1, 0, -3.1), V(5.6, 1.9, 2.9)) : new THREE.Box3(V(-4.4, 0, -4.2), V(4.4, 1.9, 4.1))),
      update(s, now) {
        const at = spots(s);
        const split = isCut(s);
        ringCables.forEach((c) => (c.visible = !split));
        cutCables.forEach((c) => (c.visible = split));
        s.nodes.forEach((n, i) => {
          const o = nodes[i];
          e.to(o.g, at[i], now ? 0 : 700);
          paintAll(o.panel, e.mat(n.alive ? COLOR[n.role] : 'redSoft'));
          paintAll(o.base, e.mat(n.alive ? 'base2' : 'red'));
          paintAll(o.leds, e.mat(n.alive ? 'court' : 'red'));
          o.crown.visible = n.alive && n.role === 'leader';
          o.flag.visible = n.alive && n.role === 'candidate';
          const from = Math.max(0, n.log.length - 6);
          o.log.sync(n.log.slice(from).map((_, k) => ({ i: from + k, k, done: from + k < n.commit })), (x) => x.i, (x) => ({ x: (x.k - 2.5) * 0.32 }), { first: now, paint: (x, m) => paintAll(find(m, 'node:face'), e.mat(x.done ? 'court' : 'mark')) });
          const role = !n.alive ? 'chết' : n.role === 'leader' ? 'leader' : n.role === 'candidate' ? `ứng cử, ${n.votes.length} phiếu` : 'follower';
          // Nhãn nằm trên vương miện hoặc lá cờ.
          e.label(`part:s${i}`, `S${i + 1}`, o.g, { dy: o.crown.visible ? 1.75 : o.flag.visible ? 2.15 : 1.4 });
          e.flag(`s${i}`, `S${i + 1} ${role}, term ${n.term}`, !n.alive ? 'red' : n.role === 'leader' ? 'ink' : n.role === 'candidate' ? 'mark' : null);
        });
        wall.visible = split;
        e.label('cut', split ? 'Mạng đứt' : null, V(-1.35, 1.2, -2.7), { prio: 9, tone: 'red' });

        // Thư đi theo dây mạng: nhịp tim (tím), xin phiếu (vàng), bỏ phiếu (xanh).
        if (s.t !== t) {
          for (const m of [...mail.children]) {
            e.kill(m);
            mail.remove(m);
          }
        }
        if (s.t > t && t >= 0) {
          for (const msg of s.msgs) {
            const a = at[msg.from];
            const b = at[msg.to];
            const len = Math.hypot(b.x - a.x, b.z - a.z);
            // Đi bên phải chiều gửi, để thư đi và thư về không đè nhau.
            const side = { x: (-(b.z - a.z) / len) * 0.18, z: ((b.x - a.x) / len) * 0.18 };
            const m = msgTpl[msg.kind].clone(true);
            mail.add(m);
            const place = (k: number) => {
              const u = 0.16 + k * 0.68;
              m.visible = true;
              m.position.set(a.x + (b.x - a.x) * u + side.x, 0.3, a.z + (b.z - a.z) * u + side.z);
            };
            m.visible = false;
            // Giảm chuyển động: để thư đứng giữa đường cho tới nhịp sau.
            if (!e.motion) place(0.6);
            else e.animate(m, 'fly', 520, place, () => mail.remove(m), msg.kind === 'vote' ? 420 : 0);
          }
        }
        t = s.t;
        e.invalidate();
      },
    };
  },
  viewKey: (s) => String(isCut(s)),
  sim: { step, ms: 1050, settled: (s) => s.quietFor >= 9, auto: true },
  status: (s) => {
    const ls = leaders(s);
    const main = mainLeader(s);
    const canCommit = [0, 1].some((g) => s.nodes.filter((n) => n.alive && s.group[n.id] === g).length >= MAJORITY);
    return {
      text: s.note,
      tone: !canCommit ? 'red' : ls.length > 1 ? 'mark' : ls.length ? 'court' : 'mark',
      counters: [
        { label: 'Term cao nhất', value: String(Math.max(...s.nodes.map((n) => n.term))) },
        { label: 'Leader', value: ls.length ? ls.map((l) => `S${l.id + 1}`).join(', ') : 'chưa có', tone: ls.length === 1 ? 'court' : 'mark' },
        { label: 'Mục đã commit', value: String(Math.max(...s.nodes.map((n) => n.commit))), tone: 'court' },
        { label: 'Mục chưa commit', value: String(main ? Math.max(...ls.map((l) => l.log.length - l.commit)) : 0) },
      ],
    };
  },
  Actions: ({ s, set }) => {
    const ls = [...leaders(s)].sort((a, b) => a.id - b.id);
    const main = mainLeader(s);
    const dead = s.nodes.find((n) => !n.alive);
    return (
      <>
        <Row>
          {ls.length ? (
            ls.map((l) => <Btn key={l.id} small kind="primary" label={`Ghi vào S${l.id + 1} (term ${l.term})`} onPress={() => set((v) => propose(v, l.id))} />)
          ) : (
            <Btn small kind="primary" label="Chưa có leader để ghi" disabled onPress={() => {}} />
          )}
        </Row>
        <Row>
          <Btn small tone="red" label={main ? `Tắt leader S${main.id + 1}` : 'Tắt leader'} disabled={!main} onPress={() => main && set((v) => setAlive(v, main.id, false))} />
          <Btn small tone="court" label={dead ? `Bật lại S${dead.id + 1}` : 'Bật lại node'} disabled={!dead} onPress={() => dead && set((v) => setAlive(v, dead.id, true))} />
          {isCut(s) ? <Btn small tone="court" label="Nối lại mạng" onPress={() => set(heal)} /> : <Btn small tone="red" label="Cắt mạng 2 | 3" onPress={() => set(cut)} />}
        </Row>
      </>
    );
  },
});
