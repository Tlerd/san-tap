import React from 'react';
import { Btn, Row, Segmented, Slider, Toggle } from '../ui';
import { Keyed, V, THREE, type FlowHandle } from './engine';
import { QUEUE_LIMIT, initLB, p95, patchServer, setHealth, setServers, step, waiting, type Algo, type LB, type Req, type Server } from './logic/balancer';
import { buildPolyline, samplePolyline } from './logic/flow';
import { defineScene } from './types';

const LANE = 1.95;
const Z = -3.4;
const laneX = (i: number, n: number) => (i - (n - 1) / 2) * LANE;

/** Tìm node con theo tên gốc trong glTF (three.js bỏ dấu ":" khỏi `name`). */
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
const slotZ = (i: number) => Z + 0.98 + i * 0.46;

export const scene = defineScene<LB>({
  model: 'load-balancer-3d',
  init: () => initLB(3, 2),
  build(e) {
    e.sheet(13, 13, { y: -0.03, z: 0.6 });
    const must = (name: string) => {
      const o = e.node(name);
      if (!o) throw new Error(`Thiếu node ${name} trong mô hình`);
      return o;
    };
    const serverTpl = must('node:tpl-server');
    const reqTpl = must('node:tpl-req');
    serverTpl.removeFromParent();
    reqTpl.removeFromParent();
    const lb = must('part:lb');
    const ports = [0, 1, 2, 3, 4, 5].map((i) => must(`node:port${i}`));
    const cables = [1, 2, 3, 4, 5, 6].map((n) => Array.from({ length: n }, (_, i) => must(`trace:c${n}:${i}`)));
    const paths = [1, 2, 3, 4, 5, 6].map((n) => e.flows(`c${n}`));
    const incoming = e.flows('in').map((p) => e.flow(p, { color: 'ink', width: 0.05, speed: 2.5, on: false }));
    const flows = new Map<string, FlowHandle>();

    type Box = { s: Server; n: number };
    const holder = e.group();
    const servers = new Keyed<Box>(e, ({ s }, parent) => {
      const g = serverTpl.clone(true);
      g.userData.part = `server-${s.id}`;
      parent.add(g);
      g.userData.bits = { shell: find(g, 'node:shell'), lamps: [0, 1, 2].map((i) => find(g, `node:lamp${i}`)), gate: find(g, 'node:gate') };
      return g;
    }, holder);

    const crowd = e.group();
    const queued = new Map<number, THREE.Object3D>();
    const still: THREE.Object3D[] = [];
    const packet = (red: boolean) => {
      const m = reqTpl.clone(true);
      if (red) paintAll(m, e.mat('red'));
      crowd.add(m);
      return m;
    };
    /** Gói tin đi từ load balancer theo cáp tới làn chờ. */
    const travel = (m: THREE.Object3D, points: THREE.Vector3[], ms: number, done?: () => void, delay = 0) => {
      const line = buildPolyline(points);
      // Đặt sẵn ở đầu cáp: khi cảnh đang ngoài màn hình, gói chưa chạy cũng không nằm giữa sàn.
      m.position.copy(points[0]);
      m.visible = delay === 0 || !e.motion;
      e.animate(m, 'pose', ms, (k) => {
        const at = samplePolyline(line, k).pos;
        m.position.set(at.x, at.y, at.z);
        m.visible = true;
      }, done, delay);
    };
    const route = (n: number, id: number, end: THREE.Vector3) => [...paths[n - 1][id].map((p) => V(p.x, p.y + 0.02, p.z)), end];

    const parts: Record<string, THREE.Object3D> = { lb };
    for (const i of [0, 1, 2, 3, 4, 5]) Object.defineProperty(parts, `server-${i}`, { enumerable: true, get: () => servers.get(i) });
    let t = -1;
    return {
      parts,
      view: e.narrow ? { az: 0, el: 52 } : { az: 0, el: 40 },
      minFocus: 4,
      labelAt: { lb: V(e.narrow ? -1.9 : 0, 0, 5.3) },
      home: (s) => {
        const w = Math.max(3.4, (s.servers.length * LANE) / 2);
        return new THREE.Box3(V(-w, 0, Z - 0.6), V(w, 1.7, 5.6));
      },
      update(s, now) {
        const n = s.servers.length;
        const stepped = !now && t >= 0 && s.t > t;
        servers.sync(s.servers.map((x) => ({ s: x, n })), (b) => b.s.id, (b) => ({ x: laneX(b.s.id, n), z: Z }), {
          first: now,
          from: (b) => ({ x: laneX(b.s.id, n), z: Z, s: 0.01 }),
          paint: ({ s: v }, o) => {
            const { shell, lamps, gate } = o.userData.bits as { shell: THREE.Object3D; lamps: THREE.Object3D[]; gate: THREE.Object3D };
            paintAll(shell, e.mat(!v.alive ? 'redSoft' : v.slow ? 'markSoft' : 'base2'));
            lamps.forEach((l, i) => paintAll(l, e.mat(!v.alive ? 'red' : v.slow ? (i ? 'base3' : 'mark') : 'court')));
            gate.visible = !v.inRotation;
          },
        });

        const sent = new Set(s.lastSent.map((q) => q.server));
        cables.forEach((set, m) => set.forEach((c) => (c.visible = m === n - 1)));
        for (const h of flows.values()) h.setOn(false);
        if (s.t > 0) {
          for (const v of s.servers) {
            if (!sent.has(v.id)) continue;
            const key = `${n}:${v.id}`;
            let h = flows.get(key);
            if (!h) flows.set(key, (h = e.flow(paths[n - 1][v.id], { width: 0.045, speed: 3, on: false })));
            h.setColor(v.alive ? 'court' : 'red');
            h.setOn(true);
          }
        }
        for (const h of incoming) h.setOn(s.t > 0);
        ports.forEach((p, i) => {
          p.visible = i < n;
          paintAll(p, e.mat(sent.has(i) ? (s.servers[i]?.alive ? 'court' : 'red') : 'base3'));
        });

        for (const v of s.servers) {
          const text = `Server ${v.id + 1}${!v.alive ? ' chết' : v.slow ? ' chậm' : ''}${v.queue.length ? `, chờ ${v.queue.length}` : ''}`;
          const tone = !v.alive || v.queue.length >= QUEUE_LIMIT - 1 ? 'red' : null;
          e.flag(`server-${v.id}`, text, tone);
          // Server 4 trở đi không có trong danh sách bộ phận, nên có nhãn riêng.
          if (v.id > 2) e.label(`x${v.id}`, text, V(laneX(v.id, n), 1.7, Z), { prio: 1, tone: tone ?? 'plain' });
        }
        for (let i = Math.max(3, n); i < 6; i++) e.label(`x${i}`, null);
        for (let i = 0; i < 3; i++) e.labelState(`part:server-${i}`, { on: i < n });

        const live = new Set<number>();
        for (const v of s.servers) {
          v.queue.forEach((r, i) => {
            live.add(r.id);
            const x = laneX(v.id, n);
            let m = queued.get(r.id);
            if (!m) {
              queued.set(r.id, (m = packet(false)));
              if (stepped) return travel(m, route(n, v.id, V(x, 0.07, slotZ(i))), 420);
              m.position.set(x, 0.07, slotZ(i));
            } else e.to(m, { x, y: 0.07, z: slotZ(i) }, now ? 0 : 420);
          });
        }
        for (const [id, m] of queued) {
          if (live.has(id)) continue;
          queued.delete(id);
          e.to(m, { z: Z + 0.4, y: 0.3, s: 0.0001 }, now ? 0 : 300, () => m.removeFromParent());
        }
        // Đồng hồ quay về 0 (Làm lại) thì dọn gói còn đang bay.
        if (s.t === 0) for (const m of [...crowd.children]) if (![...queued.values()].includes(m)) m.removeFromParent();

        // Request được xử lý ngay trong nhịp (hoặc bị lỗi) cũng phải thấy nó đi tới đâu.
        if (stepped) {
          for (const m of still.splice(0)) m.removeFromParent();
          s.lastSent.forEach((q, i) => {
            if (q.server === null || !s.servers[q.server] || live.has(q.req)) return;
            const v = s.servers[q.server];
            const lost = !v.alive || v.queue.length >= QUEUE_LIMIT;
            const m = packet(lost);
            const end = V(laneX(v.id, n), 0.07, v.alive && lost ? slotZ(QUEUE_LIMIT - 1) : slotZ(0) - 0.3);
            // Giảm chuyển động: để gói đứng ở nơi nó tới, tới nhịp sau mới dọn.
            if (!e.motion) return void (m.position.copy(end), still.push(m));
            travel(m, route(n, v.id, end), 620, () => m.removeFromParent(), i * 45);
          });
        }
        t = s.t;
        e.invalidate();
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
