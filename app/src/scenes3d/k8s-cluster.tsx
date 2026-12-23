import React from 'react';
import { Btn, Row, Slider } from '../ui';
import { Keyed, V, type Paint, type THREE } from './engine';
import { initCluster, killPod, readyPods, reconcile, setNode, setReplicas, settled, type Cluster, type Pod } from './logic/k8s';
import { defineScene } from './types';

const NX = [-3.5, 0, 3.5];
const SLOTS = 6;

export const scene = defineScene<Cluster>({
  init: (p) => initCluster(typeof p.replicas === 'number' ? Math.max(1, Math.min(9, p.replicas)) : 3),
  build(e) {
    e.sheet(12.5, 10.5);
    e.box(10.2, 0.2, 2.1, 'base', { z: -3.5, r: 0.06 });
    const etcd = e.group({ x: -3.9, y: 0.2, z: -3.5, part: 'etcd' });
    e.db(0.6, 1, 'court', { parent: etcd });
    const api = e.group({ x: -1.3, y: 0.2, z: -3.5, part: 'api' });
    e.box(2, 0.95, 1.2, 'ink', { parent: api, r: 0.12 });
    e.decal('API', 0.5, e.c.onInk, { parent: api, y: 0.48, z: 0.61 });
    const controller = e.group({ x: 1.35, y: 0.2, z: -3.5, part: 'controller' });
    e.box(1.3, 0.75, 1.1, 'violet', { parent: controller, r: 0.1 });
    // Bánh xe quay: vòng lặp so sánh.
    const wheel = e.group({ parent: controller, y: 0.95 });
    e.cyl(0.42, 0.14, 'mark', { parent: wheel, seg: 8 });
    e.cyl(0.16, 0.18, 'chip', { parent: wheel });
    const scheduler = e.group({ x: 3.75, y: 0.2, z: -3.5, part: 'scheduler' });
    e.box(1.3, 0.75, 1.1, 'violet', { parent: scheduler, r: 0.1 });
    e.box(0.9, 0.06, 0.66, 'white', { parent: scheduler, y: 0.78, r: 0.02 });
    for (const [x, z] of [[-0.22, -0.14], [0.22, -0.14], [-0.22, 0.14]]) e.box(0.26, 0.05, 0.18, 'court', { parent: scheduler, x, z, y: 0.84, r: 0.01 });

    const nodes = NX.map((x, i) => {
      const g = e.group({ x, z: 0.2, part: `node-${i}` });
      const slab = e.box(3.1, 0.26, 3, 'base2', { parent: g, r: 0.08 });
      e.box(2.7, 0.3, 0.42, 'base3', { parent: g, y: 0.26, z: -1.15, r: 0.05 });
      e.decal('kubelet', 0.26, e.dark ? 'chip' : 'white', { parent: g, y: 0.42, z: -0.93 });
      const lamp = e.ball(0.13, 'court', { parent: g, x: 1.15, y: 0.68, z: -1.15 });
      return { g, slab, lamp };
    });
    const service = e.group({ z: 3.7, part: 'service' });
    e.box(10, 0.42, 0.95, 'court', { parent: service, r: 0.12 });
    e.decal('Service', 0.44, e.c.onInk, { parent: service, y: 0.43, flat: true });

    // Mỗi pod giữ một ô cố định trên node cho tới khi mất.
    const slot = new Map<number, { node: number; i: number }>();
    const place = (p: Pod, pods: Pod[]) => {
      if (p.node === null) {
        const k = pods.filter((x) => x.node === null).indexOf(p);
        return { x: 4.6 - k * 0.62, y: 1.55, z: -2.1, s: 0.8 };
      }
      let sl = slot.get(p.id);
      if (!sl || sl.node !== p.node) {
        const taken = new Set([...slot].filter(([id, v]) => v.node === p.node && id !== p.id).map(([, v]) => v.i));
        let i = 0;
        while (taken.has(i) && i < SLOTS - 1) i++;
        slot.set(p.id, (sl = { node: p.node, i }));
      }
      return { x: NX[p.node] + ((sl.i % 3) - 1) * 0.92, y: 0.26, z: -0.12 + Math.floor(sl.i / 3) * 0.92 };
    };
    const layer = e.group();
    const pods = new Keyed<Pod>(e, (_, parent) => {
      const g = e.group({ parent });
      const m = e.box(0.72, 0.62, 0.72, 'court', { parent: g, r: 0.14 });
      e.box(0.4, 0.1, 0.4, 'white', { parent: g, y: 0.6, r: 0.03 });
      g.userData.body = m;
      return g;
    }, layer);
    let t = -1;
    return {
      parts: { api, etcd, controller, scheduler, service, 'node-0': nodes[0].g, 'node-1': nodes[1].g, 'node-2': nodes[2].g },
      view: e.narrow ? { az: 0, el: 52 } : { az: 0, el: 40 },
      labelAt: { 'node-0': V(NX[0] - 0.7, 0.8, -0.95), 'node-1': V(NX[1] - 0.7, 0.8, -0.95), 'node-2': V(NX[2] - 0.7, 0.8, -0.95), service: V(4.2, 0.45, 3.7), controller: V(1.35, 1.35, -3.5) },
      minFocus: 4,
      update(s, now) {
        for (const id of [...slot.keys()]) if (!s.pods.some((p) => p.id === id)) slot.delete(id);
        pods.sync(s.pods, (p) => p.id, (p) => place(p, s.pods), {
          first: now,
          dur: 550,
          from: () => ({ x: 1.35, y: 1.4, z: -3, s: 0.01 }),
          paint: (p, o) => {
            const dead = p.node !== null && !s.nodes[p.node].alive;
            const paint: Paint = dead ? 'red' : p.phase === 'Running' ? 'court' : p.phase === 'Terminating' ? 'base3' : p.phase === 'Creating' ? 'mark' : 'white';
            (o.userData.body as THREE.Mesh).material = e.mat(paint);
            o.userData.part = `pod-${p.id}`;
          },
        });
        s.nodes.forEach((n, i) => {
          nodes[i].slab.material = e.mat(n.alive ? 'base2' : 'redSoft');
          nodes[i].lamp.material = e.mat(!n.alive && n.ready ? 'mark' : n.ready ? 'court' : 'red');
          e.flag(`node-${i}`, n.alive ? (n.ready ? `Node ${i + 1}` : `Node ${i + 1} chờ báo cáo`) : n.ready ? `Node ${i + 1} đã chết, chưa ai biết` : `Node ${i + 1} NotReady`, n.alive ? null : 'red');
        });
        if (s.t !== t && t >= 0 && s.t > t) {
          e.to(wheel, { ry: wheel.rotation.y + Math.PI / 4 }, 400);
          if (s.target !== null) {
            const p = s.pods.find((x) => x.id === s.target);
            if (p && p.node !== null) {
              const q = place(p, s.pods);
              const ok = s.nodes[p.node].alive;
              e.fly([V(q.x * 0.6, 0.6, 3.5), V(q.x, 1, q.z)], { key: 'traffic', ball: true, size: 0.3, ms: 520, paint: ok ? 'mark' : 'red' });
            }
          }
        }
        t = s.t;
        const wait = s.pods.filter((p) => p.phase === 'Pending').length;
        e.label('pending', wait ? `${wait} pod chờ chỗ` : null, V(4.2, 2.2, -2.1), { prio: 9, tone: 'mark' });
      },
    };
  },
  sim: { step: reconcile, ms: 900, settled: (s) => s.t > 0 && settled(s), auto: true },
  pick: (s, id) => (id.startsWith('pod-') ? killPod(s, Number(id.slice(4))) : null),
  status: (s) => {
    const ready = readyPods(s).length;
    const real = s.pods.filter((p) => p.phase === 'Running' && p.node !== null && s.nodes[p.node].alive).length;
    return {
      text: s.note,
      tone: real === s.desired ? 'court' : 'mark',
      counters: [
        { label: 'Mong muốn', value: String(s.desired) },
        { label: 'Service tin là sẵn sàng', value: String(ready), tone: ready === s.desired ? 'court' : 'red' },
        { label: 'Đang chạy thật', value: String(real), tone: real === s.desired ? 'court' : 'red' },
        { label: 'Request xong / lỗi', value: `${s.served} / ${s.errors}`, tone: s.errors ? 'red' : undefined },
      ],
    };
  },
  Actions: ({ s, set }) => {
    const victim = readyPods(s)[0];
    return (
      <>
        <Slider label="Số pod mong muốn (replicas)" min={1} max={9} value={s.desired} onChange={(n) => set((v) => setReplicas(v, n))} />
        <Row>
          <Btn small tone="red" label={victim ? `Giết pod ${victim.id}` : 'Không còn pod để giết'} disabled={!victim} onPress={() => victim && set((v) => killPod(v, victim.id))} />
          {s.nodes.map((n) => (
            <Btn key={n.id} small tone={n.alive ? 'red' : 'court'} label={n.alive ? `Tắt node ${n.id + 1}` : `Bật node ${n.id + 1}`} onPress={() => set((v) => setNode(v, n.id, !n.alive))} />
          ))}
        </Row>
      </>
    );
  },
});
