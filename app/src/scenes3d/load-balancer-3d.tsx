import React from 'react';
import { Btn, Row, Segmented, Slider, Toggle } from '../ui';
import { Keyed, V, THREE } from './engine';
import { QUEUE_LIMIT, initLB, p95, patchServer, setHealth, setServers, step, waiting, type Algo, type LB, type Req, type Server } from './logic/balancer';
import { defineScene } from './types';

const LANE = 1.95;
const Z = -3.4;
const laneX = (i: number, n: number) => (i - (n - 1) / 2) * LANE;

export const scene = defineScene<LB>({
  init: () => initLB(3, 2),
  build(e) {
    e.sheet(13, 11.5);
    const lb = e.group({ z: 4.1, part: 'lb' });
    e.cyl(1.15, 0.35, 'base3', { parent: lb, seg: 40 });
    e.cyl(0.9, 0.55, 'ink', { parent: lb, y: 0.35, seg: 40 });
    const arm = e.group({ parent: lb, y: 0.95 });
    e.arrow(V(0, 0, 0.45), V(0, 0, -0.75), 'mark', 0.16, arm);

    type Box = { s: Server; n: number };
    const holder = e.group();
    const servers = new Keyed<Box>(e, ({ s }, parent) => {
      const g = e.group({ parent, part: `server-${s.id}` });
      const body = e.box(1.35, 1.5, 1.05, 'base2', { parent: g, r: 0.1 });
      const lamps = [0.35, 0.72, 1.09].map((y) => e.box(0.95, 0.15, 0.05, 'court', { parent: g, y, z: 0.53, r: 0.02 }));
      // Làn chờ kẻ vạch như sân.
      const lane = e.group({ parent: g });
      for (const x of [-0.42, 0.42]) e.box(0.06, 0.03, QUEUE_LIMIT * 0.46 + 0.3, 'mark', { parent: lane, x, z: 0.75 + QUEUE_LIMIT * 0.23, r: 0.01, shadow: false });
      const gate = e.group({ parent: g, z: 0.75 + QUEUE_LIMIT * 0.46 });
      for (const x of [-0.52, 0.52]) e.box(0.1, 0.62, 0.1, 'base3', { parent: gate, x, r: 0.02 });
      e.box(1.1, 0.14, 0.12, 'red', { parent: gate, y: 0.42, r: 0.03 });
      g.userData.bits = { body, lamps, gate };
      return g;
    }, holder);
    const crowd = e.group();
    const reqs = new Keyed<Req & { x: number; i: number; slow: boolean }>(e, (_, parent) => e.ball(0.19, 'ink', { parent }), crowd);
    const parts: Record<string, THREE.Object3D> = { lb };
    for (const i of [0, 1, 2, 3, 4, 5]) Object.defineProperty(parts, `server-${i}`, { enumerable: true, get: () => servers.get(i) });
    let t = -1;
    return {
      parts,
      view: e.narrow ? { az: 0, el: 48 } : { az: 0, el: 38 },
      minFocus: 4,
      labelAt: { lb: V(e.narrow ? -1.9 : 0, 0, 5.3) },
      home: (s) => {
        const w = Math.max(3.4, (s.servers.length * LANE) / 2);
        return new THREE.Box3(V(-w, 0, Z - 0.6), V(w, 1.7, 5.2));
      },
      update(s, now) {
        const n = s.servers.length;
        servers.sync(s.servers.map((x) => ({ s: x, n })), (b) => b.s.id, (b) => ({ x: laneX(b.s.id, n), z: Z }), {
          first: now,
          from: (b) => ({ x: laneX(b.s.id, n), z: Z, s: 0.01 }),
          paint: ({ s: v }, o) => {
            const { body, lamps, gate } = o.userData.bits as { body: THREE.Mesh; lamps: THREE.Mesh[]; gate: THREE.Object3D };
            body.material = e.mat(!v.alive ? 'redSoft' : v.slow ? 'markSoft' : 'base2');
            lamps.forEach((l, i) => (l.material = e.mat(!v.alive ? 'red' : v.slow ? (i ? 'base3' : 'mark') : 'court')));
            gate.visible = !v.inRotation;
          },
        });
        for (const v of s.servers) {
          const text = `Server ${v.id + 1}${!v.alive ? ' chết' : v.slow ? ' chậm' : ''}${v.queue.length ? `, chờ ${v.queue.length}` : ''}`;
          const tone = !v.alive || v.queue.length >= QUEUE_LIMIT - 1 ? 'red' : null;
          e.flag(`server-${v.id}`, text, tone);
          // Server 4 trở đi không có trong danh sách bộ phận, nên có nhãn riêng.
          if (v.id > 2) e.label(`x${v.id}`, text, V(laneX(v.id, n), 1.5, Z), { prio: 1, tone: tone ?? 'plain' });
        }
        for (let i = Math.max(3, n); i < 6; i++) e.label(`x${i}`, null);
        for (let i = 0; i < 3; i++) e.labelState(`part:server-${i}`, { on: i < n });
        const list = s.servers.flatMap((v) => v.queue.map((r, i) => ({ ...r, x: laneX(v.id, n), i, slow: v.slow })));
        reqs.sync(list, (r) => r.id, (r) => ({ x: r.x, y: 0.2, z: Z + 0.98 + r.i * 0.46, s: 0.38 }), { first: now, dur: 260, from: () => ({ x: 0, y: 0.6, z: 3.4, s: 0.38 }), exit: { z: Z, y: 0.7 } });
        if (s.t > t && t >= 0 && s.lastSent.length) {
          const to = s.lastSent[s.lastSent.length - 1].server;
          if (to !== null) {
            const x = laneX(to, n);
            e.to(arm, { ry: Math.atan2(-x, 4.1 - (Z + 4)) }, 200);
          }
          for (const q of s.lastSent) if (q.server !== null && s.servers[q.server] && !s.servers[q.server].alive) e.fly([V(0, 0.7, 3.4), V(laneX(q.server, n), 0.9, Z + 0.8)], { key: 'lost', ball: true, paint: 'red', size: 0.38, ms: 300, lift: 0.05 });
        }
        t = s.t;
      },
    };
  },
  sim: { step, ms: 340, settled: (s) => s.t > 0 && s.t % 80 === 0 },
  viewKey: (s) => String(s.servers.length > 3 ? s.servers.length : 3),
  status: (s) => ({
    text: s.note,
    tone: s.errors && s.lastSent.length && s.servers.some((v) => !v.alive && v.inRotation) ? 'red' : waiting(s) > 8 ? 'mark' : 'court',
    counters: [
      { label: 'Đang chờ', value: String(waiting(s)), tone: waiting(s) > 8 ? 'red' : undefined },
      { label: 'Chờ lâu, p95 (ví dụ)', value: `${p95(s.waits) * 100} ms` },
      { label: 'Đã xong', value: String(s.served), tone: 'court' },
      { label: 'Lỗi', value: String(s.errors), tone: s.errors ? 'red' : undefined },
    ],
  }),
  Actions: ({ s, set }) => {
    const first = s.servers[0];
    return (
      <>
        <Row gap={16}>
          <Slider label="Số server" min={1} max={6} value={s.servers.length} onChange={(n) => set((v) => setServers(v, n))} />
          <Slider label="Request tới mỗi nhịp" min={0.5} max={6} step={0.5} value={s.rate} format={(v) => v.toLocaleString('vi-VN')} onChange={(rate) => set((v) => ({ ...v, rate }))} />
        </Row>
        <Segmented<Algo> label="Thuật toán" value={s.algo} onChange={(algo) => set((v) => ({ ...v, algo }))} options={[{ value: 'rr', label: 'Round robin' }, { value: 'least', label: 'Ít kết nối nhất' }]} />
        <Toggle label="Server 1 chạy chậm gấp 4" value={first.slow} onChange={(slow) => set((v) => patchServer(v, 0, { slow }))} />
        <Toggle label="Health check" value={s.health} onChange={(h) => set((v) => setHealth(v, h))} />
        <Row>
          <Btn small tone={first.alive ? 'red' : 'court'} label={first.alive ? 'Tắt server 1' : 'Bật lại server 1'} onPress={() => set((v) => patchServer(v, 0, { alive: !v.servers[0].alive }))} />
        </Row>
      </>
    );
  },
});
