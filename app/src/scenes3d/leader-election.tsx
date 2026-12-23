import React from 'react';
import { Btn, Row } from '../ui';
import { Keyed, V, type Paint, type THREE } from './engine';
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

export const scene = defineScene<RaftState>({
  init: initRaft,
  build(e) {
    e.sheet(13, 10.5);
    const parts: Record<string, THREE.Object3D> = {};
    const nodes = [0, 1, 2, 3, 4].map((i) => {
      const g = e.group({ ...ringSpot(i), part: `s${i}` });
      parts[`s${i}`] = g;
      const base = e.cyl(0.95, 0.24, 'base2', { parent: g });
      const body = e.box(1.05, 1.05, 0.85, 'base3', { parent: g, y: 0.24, r: 0.18 });
      const eyes = [-0.2, 0.2].map((x) => e.ball(0.075, 'white', { parent: g, x, y: 0.86, z: 0.44 }));
      const crown = e.group({ parent: g, y: 1.29 });
      e.cyl(0.36, 0.14, 'mark', { parent: crown, seg: 20 });
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        e.cyl(0.11, 0.24, 'mark', { parent: crown, x: Math.sin(a) * 0.27, z: Math.cos(a) * 0.27, y: 0.12, top: 0.01, seg: 8 });
      }
      const flag = e.group({ parent: g, y: 1.25 });
      e.cyl(0.035, 0.8, 'chip', { parent: flag });
      e.box(0.46, 0.28, 0.05, 'mark', { parent: flag, x: 0.25, y: 0.5, r: 0.02 });
      const log = new Keyed<{ i: number; done: boolean }>(e, (_, p) => e.box(0.27, 0.27, 0.27, 'court', { parent: p, r: 0.05 }), e.group({ parent: g, z: 1.12, y: 0.135 }));
      return { g, base, body, eyes, crown, flag, log };
    });
    const wall = e.group({ x: -1.35, z: 0.2 });
    for (let k = 0; k < 6; k++) e.box(0.24, 1, 0.9, k % 2 ? 'white' : 'red', { parent: wall, z: (k - 2.5) * 1.12, r: 0.06 });
    wall.userData.ghost = true;
    let t = -1;
    const COLOR: Record<string, Paint> = { leader: 'ink', candidate: 'violet', follower: 'base3' };
    return {
      parts,
      view: e.narrow ? { az: 0, el: 48 } : { az: 0, el: 36 },
      minFocus: 3.6,
      update(s, now) {
        const at = spots(s);
        s.nodes.forEach((n, i) => {
          const o = nodes[i];
          e.to(o.g, at[i], now ? 0 : 700);
          o.body.material = e.mat(n.alive ? COLOR[n.role] : 'redSoft');
          o.base.material = e.mat(n.alive ? 'base2' : 'red');
          o.eyes.forEach((m) => (m.visible = n.alive));
          o.crown.visible = n.alive && n.role === 'leader';
          o.flag.visible = n.alive && n.role === 'candidate';
          const from = Math.max(0, n.log.length - 6);
          o.log.sync(n.log.slice(from).map((_, k) => ({ i: from + k, done: from + k < n.commit })), (x) => x.i, (x) => ({ x: (x.i - from - (Math.min(6, n.log.length) - 1) / 2) * 0.32 }), { first: now, paint: (x, m) => ((m as THREE.Mesh).material = e.mat(x.done ? 'court' : 'mark')) });
          const role = !n.alive ? 'chết' : n.role === 'leader' ? 'leader' : n.role === 'candidate' ? `ứng cử, ${n.votes.length} phiếu` : 'follower';
          // Nhãn nằm trên vương miện hoặc lá cờ.
          e.label(`part:s${i}`, `S${i + 1}`, o.g, { dy: o.crown.visible ? 1.72 : o.flag.visible ? 2.1 : 1.32 });
          e.flag(`s${i}`, `S${i + 1} ${role}, term ${n.term}`, !n.alive ? 'red' : n.role === 'leader' ? 'ink' : n.role === 'candidate' ? 'mark' : null);
        });
        wall.visible = isCut(s);
        e.label('cut', isCut(s) ? 'Mạng đứt' : null, V(-1.35, 1.2, -2.7), { prio: 9, tone: 'red' });
        if (s.t > t && t >= 0) {
          const P: Record<string, Paint> = { heartbeat: 'ink', 'vote-request': 'mark', vote: 'court' };
          for (const m of s.msgs) {
            const [a, b] = [at[m.from], at[m.to]];
            e.fly([V(a.x, 1, a.z), V(b.x, 1, b.z)], { key: 'msg', ball: true, size: m.kind === 'heartbeat' ? 0.2 : 0.32, paint: P[m.kind], ms: 520, delay: m.kind === 'vote' ? 420 : 0, lift: 0.12 });
          }
        }
        t = s.t;
      },
    };
  },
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
