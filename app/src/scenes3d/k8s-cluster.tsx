import React from 'react';
import { Btn, Row, Slider, Txt } from '../ui';
import { Keyed, V, type Paint, type THREE } from './engine';
import { signals } from './logic/k8s-signals';
import { initCluster, killPod, readyPods, reconcile, setNode, setReplicas, settled, type Cluster, type Pod } from './logic/k8s';
import { defineScene } from './types';

const NX = [-3.5, 0, 3.5];

function meshesOf(o: THREE.Object3D): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  o.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) out.push(c as THREE.Mesh);
  });
  return out;
}
/** Đổi màu cả cụm mesh, `null` thì trả về vật liệu gốc của mô hình. */
function painter(o: THREE.Object3D) {
  const list = meshesOf(o).map((m) => ({ m, own: m.material }));
  return (mat: THREE.Material | null) => list.forEach((x) => (x.m.material = mat ?? x.own));
}
const SLOTS = 6;

export const scene = defineScene<Cluster>({
  model: 'k8s-cluster',
  init: (p) => initCluster(typeof p.replicas === 'number' ? Math.max(1, Math.min(9, p.replicas)) : 3),
  build(e) {
    e.sheet(12.5, 10.5);
    const must = (name: string) => {
      const o = e.node(name);
      if (!o) throw new Error(`Thiếu node ${name} trong mô hình`);
      return o;
    };
    const api = must('part:api');
    const etcd = must('part:etcd');
    const controller = must('part:controller');
    const scheduler = must('part:scheduler');
    const service = must('part:service');
    const wheel = must('node:wheel');
    const podModel = must('node:pod');
    podModel.removeFromParent();

    e.decal('API', 0.34, 'white', { parent: api, y: 1.0, flat: true });
    const nodes = NX.map((_, i) => {
      const g = must(`part:node-${i}`);
      e.decal('kubelet', 0.24, 'white', { parent: g, x: -0.35, y: 0.565, z: -1.04, flat: true });
      return { g, deck: painter(must(`node:deck-${i}`)), lamp: painter(must(`node:lamp-${i}`)) };
    });
    const traffic = e.flows('net').map((pts) => e.flow(pts, { color: 'mark', width: 0.075, speed: 1.6, on: false }));
    const beats = e.flows('hb').map((pts) => e.flow(pts, { color: 'court', width: 0.055, speed: 0.9, on: false }));

    // Mỗi pod giữ một ô cố định trên node cho tới khi mất.
    const slot = new Map<number, { node: number; i: number }>();
    const place = (p: Pod, pods: Pod[]) => {
      if (p.node === null) {
        const k = pods.filter((x) => x.node === null).indexOf(p);
        const n = pods.filter((x) => x.node === null).length;
        return { x: 4.7 - k * Math.min(0.62, 2.9 / Math.max(1, n - 1)), y: 0.52, z: -1.9, s: 0.75 };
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
    const bodies = new WeakMap<THREE.Object3D, THREE.Mesh[]>();
    const pods = new Keyed<Pod>(e, (_, parent) => {
      const g = e.group({ parent });
      const model = podModel.clone(true);
      g.add(model);
      let body: THREE.Object3D = model;
      model.traverse((o) => {
        if (o.userData.name === 'node:pod-body' || o.name === 'node:pod-body') body = o;
      });
      bodies.set(g, meshesOf(body));
      return g;
    }, layer);
    let t = -1;
    return {
      parts: { api, etcd, controller, scheduler, service, 'node-0': nodes[0].g, 'node-1': nodes[1].g, 'node-2': nodes[2].g },
      view: e.narrow ? { az: 0, el: 52 } : { az: 0, el: 40 },
      labelAt: { 'node-0': V(NX[0] - 0.7, 0.8, -0.95), 'node-1': V(NX[1] - 0.7, 0.8, -0.95), 'node-2': V(NX[2] - 0.7, 0.8, -0.95), service: V(0, 0.1, 4.1), controller: V(1.35, 1.6, -3.5), scheduler: V(3.75, 1.4, -3.7) },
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
            for (const m of bodies.get(o) ?? []) m.material = e.mat(paint);
            o.userData.part = `pod-${p.id}`;
          },
        });
        s.nodes.forEach((n, i) => {
          nodes[i].deck(n.alive ? null : e.mat('red', 0.45));
          nodes[i].lamp(e.mat(!n.alive && n.ready ? 'mark' : n.ready ? 'court' : 'red'));
          e.flag(`node-${i}`, n.alive ? (n.ready ? `Node ${i + 1}` : `Node ${i + 1} chờ báo cáo`) : n.ready ? `Node ${i + 1} đã chết, chưa ai biết` : `Node ${i + 1} NotReady`, n.alive ? null : 'red');
        });
        signals(s).forEach((x, i) => {
          traffic[i]?.setOn(x.traffic !== 'off');
          traffic[i]?.setColor(x.traffic === 'lost' ? 'red' : 'mark');
          beats[i]?.setOn(x.heartbeat);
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
        e.label('pending', wait ? `${wait} pod chờ chỗ` : null, V(4.2, 1.3, -1.9), { prio: 9, tone: 'mark' });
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
        <Txt v="small" tone="muted">Dòng vàng: Service gửi request tới node có pod sẵn sàng, đỏ là gửi vào node đã chết. Dòng xanh: kubelet báo cáo về API server.</Txt>
      </>
    );
  },
});
