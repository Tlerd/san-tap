import React from 'react';
import { Btn, Row, Segmented, Slider } from '../ui';
import { Many, THREE, V, type Paint } from './engine';
import { buildPolyline, samplePolyline } from './logic/flow';
import { assign, buildRing, loads, movedKeys, ringPos, type RingMode } from './logic/hashring';
import { firstAfter, spread, walk } from './logic/ringlayout';
import { defineScene } from './types';

type S = { mode: RingMode; nodes: string[]; vnodes: number; moved: number[]; probe: number | null; note: string };
const KEYS = Array.from({ length: 160 }, (_, i) => `san-${i + 1}`);
const NAMES = ['A', 'B', 'C', 'D', 'E', 'F'];
const R = 4.2;
const COL_H = 0.034;
const VN = 48;
const STATION = 5.65;
const pct = (n: number) => Math.round((n / KEYS.length) * 100);
const point = (p: number, r: number) => V(Math.sin(p * Math.PI * 2) * r, 0, -Math.cos(p * Math.PI * 2) * r);

function change(s: S, next: Partial<S>, what: string): S {
  const n = { ...s, ...next };
  const moved = movedKeys(assign(s.mode, s.nodes, s.vnodes, KEYS), assign(n.mode, n.nodes, n.vnodes, KEYS));
  return { ...n, moved, probe: null, note: what };
}

export const scene = defineScene<S>({
  init: (p) => ({ mode: p.mode === 'modulo' ? 'modulo' : 'ring', nodes: NAMES.slice(0, 4), vnodes: 12, moved: [], probe: null, note: '' }),
  model: 'hash-ring',
  build(e) {
    const PAINT: Record<string, Paint> = { A: 'ink', B: 'court', C: 'base3', D: 'violet', E: 'mint', F: e.dark ? 'white' : 'chip' };
    e.sheet(13.2, 13.2, { y: -0.01 });
    const must = (name: string) => {
      const o = e.node(name);
      if (!o) throw new Error(`Thiếu node ${name} trong mô hình`);
      return o;
    };
    const ring = must('part:ring');
    const tpl = must('node:tpl-cache');
    tpl.removeFromParent();

    // Mỗi node là một cache server, có dây nối về điểm đầu tiên của nó trên vòng.
    const servers = NAMES.map((name) => {
      const g = tpl.clone(true);
      g.traverse((o) => {
        if (o.userData.name !== 'node:tint') return;
        o.traverse((m) => {
          if ((m as THREE.Mesh).isMesh) (m as THREE.Mesh).material = e.mat(PAINT[name]);
        });
      });
      g.visible = false;
      e.root.add(g);
      const link = e.box(1, 0.05, 0.08, PAINT[name], { r: 0.001, shadow: false });
      link.userData.ghost = true;
      return { name, g, link, home: V() };
    });

    const posts = new Many(e, e.boxGeo(0.14, 0.5, 0.2, 0.04), NAMES.length * VN, { part: 'vnode' });
    const keys = new Many(e, e.boxGeo(0.68, 0.32, 0.48, 0.08), KEYS.length, { part: 'keys' });
    // Bản sao đang được chép từ server cũ sang server mới.
    const copies = new Many(e, e.boxGeo(0.34, 0.16, 0.24, 0.04), KEYS.length, { shadow: false });
    copies.mesh.userData.fly = 'copy';
    copies.done(0);
    const trail = new Many(e, e.geo('ball', () => new THREE.IcosahedronGeometry(0.5, 3)), 200, { shadow: false });
    trail.mesh.userData.fly = 'trail';
    trail.done(0);
    const probe = e.ball(0.2, 'mark');
    probe.userData.fly = 'probe';
    probe.visible = false;

    const load = e.group({ y: 0.08, part: 'load' });
    const cols = NAMES.map((n) => e.box(0.56, 1, 0.56, PAINT[n], { parent: load, r: 0.02 }));
    const at = new Map(KEYS.map((k) => [k, ringPos(k)]));
    const tops = NAMES.map(() => V());
    const keySpot = (i: number) => point(at.get(KEYS[i])!, R + 0.42 + (i % 3) * 0.24);
    let prev: (string | null)[] | null = null;
    let prevMoved: number[] | null = null;
    let probed: number | null = null;
    return {
      parts: { ring, vnode: posts.mesh, keys: keys.mesh, load },
      view: e.narrow ? { az: 0, el: 62 } : { az: 0, el: 46 },
      labelAt: { ring: point(0.62, R - 0.2).setY(0.2), vnode: point(0.88, R).setY(0.8), keys: point(0.38, R + 0.55).setY(0.3), load: V(0, 0.1, 1.5) },
      minFocus: 5,
      update(s, now) {
        const owner = assign(s.mode, s.nodes, s.vnodes, KEYS);
        const vn = s.mode === 'ring' ? buildRing(s.nodes, s.vnodes) : [];
        vn.forEach((v, i) => {
          const p = point(v.pos, R);
          posts.set(i, p.x, 0.38, p.z, PAINT[v.node]);
        });
        posts.done(vn.length);
        posts.mesh.visible = vn.length > 0;

        // Vòng băm: server đứng gần điểm đầu tiên của nó. Modulo: chỉ là danh sách đánh số.
        const where = spread(
          s.nodes.map((n, i) => (s.mode === 'ring' ? ringPos(`${n}#0`) : (i + 0.5) / s.nodes.length)),
          0.12,
        );
        for (const srv of servers) {
          const idx = s.nodes.indexOf(srv.name);
          srv.link.visible = idx >= 0 && s.mode === 'ring';
          if (idx < 0) {
            if (srv.g.visible) e.to(srv.g, { s: 0.01 }, now ? 0 : 500, () => (srv.g.visible = false));
            e.label(`srv-${srv.name}`, null);
            continue;
          }
          const p = point(where[idx], STATION);
          srv.home.copy(p);
          if (!srv.g.visible) {
            srv.g.visible = true;
            srv.g.position.copy(p);
            srv.g.scale.setScalar(now ? 1 : 0.01);
          }
          e.to(srv.g, { x: p.x, z: p.z, s: 1 }, now ? 0 : 500);
          e.label(`srv-${srv.name}`, s.mode === 'modulo' ? `Node ${srv.name}, số ${idx}` : e.narrow ? srv.name : `Node ${srv.name}`, V(p.x, 0.9, p.z), { prio: 3 });
          const first = point(ringPos(`${srv.name}#0`), R + 0.2).setY(0.05);
          const end = p.clone().setY(0.05);
          srv.link.position.copy(first).add(end).multiplyScalar(0.5);
          srv.link.scale.set(first.distanceTo(end), 1, 1);
          srv.link.quaternion.setFromUnitVectors(V(1, 0, 0), end.sub(first).normalize());
        }

        // Khoá vừa chuyển nhà thì nhảy lên, đồng thời dữ liệu được chép từ server cũ sang server mới.
        const moved = new Set(s.moved);
        const fresh = s.moved !== prevMoved;
        const before = prev;
        if (fresh) {
          const home = (n: string | null) => servers.find((x) => x.name === n)?.home ?? V();
          e.animate(keys.mesh, 'keys', now ? 0 : 1400, (k) => {
            KEYS.forEach((_, i) => {
              const p = keySpot(i);
              const up = moved.has(i) ? Math.min(1, k * 2) : 0;
              const c = moved.has(i) && k < 0.5 && before ? before[i] : owner[i];
              keys.set(i, p.x, 0.1 + up * 0.55, p.z, PAINT[c ?? 'C'], 0.36 + up * 0.14);
            });
            keys.done(KEYS.length);
            let count = 0;
            if (before && k < 1) {
              for (const i of s.moved) {
                const a = home(before[i]);
                const b = home(owner[i]);
                const u = Math.max(0, Math.min(1, (k - (i % 10) * 0.02) / 0.8));
                copies.set(count++, a.x + (b.x - a.x) * u, 0.7 + Math.sin(u * Math.PI) * 1.5, a.z + (b.z - a.z) * u, PAINT[owner[i] ?? 'C']);
              }
            }
            copies.done(count);
          });
        } else {
          KEYS.forEach((_, i) => {
            const p = keySpot(i);
            const up = moved.has(i) ? 1 : 0;
            keys.set(i, p.x, 0.1 + up * 0.55, p.z, PAINT[owner[i] ?? 'C'], 0.36 + up * 0.14);
          });
          keys.done(KEYS.length);
        }
        prev = owner;
        prevMoved = s.moved;

        // Tra một khoá: đi theo chiều mũi tên tới điểm đầu tiên của một node.
        let path: THREE.Vector3[] | null = null;
        const i = s.probe;
        if (i !== null && owner[i]) {
          const srv = servers.find((x) => x.name === owner[i])!;
          const from = keySpot(i).setY(0.45);
          path = [from];
          if (s.mode === 'ring') {
            const hit = firstAfter(vn, at.get(KEYS[i])!)!;
            path.push(...walk(at.get(KEYS[i])!, hit.pos).map((p) => point(p, R).setY(0.75)));
          }
          path.push(srv.home.clone().setY(1));
        }
        if (path) {
          const pts: THREE.Vector3[] = [];
          for (let k = 1; k < path.length; k++) {
            const n = Math.max(1, Math.round(path[k].distanceTo(path[k - 1]) / 0.3));
            for (let j = 0; j < n; j++) pts.push(path[k - 1].clone().lerp(path[k], j / n));
          }
          pts.push(path[path.length - 1]);
          const shown = pts.slice(0, 200);
          shown.forEach((p, k) => trail.set(k, p.x, p.y, p.z, 'mark', 0.11));
          trail.done(shown.length);
          probe.visible = true;
          if (s.probe !== probed) {
            const line = buildPolyline(path);
            e.animate(probe, 'pose', now ? 0 : 1800, (k) => {
              const q = samplePolyline(line, k).pos;
              probe.position.set(q.x, q.y, q.z);
            });
          } else probe.position.copy(path[path.length - 1]);
          e.label('probe', `${KEYS[i!]} → Node ${owner[i!]}`, keySpot(i!).setY(0.8), { prio: 8, tone: 'mark' });
        } else {
          trail.done(0);
          probe.visible = false;
          e.label('probe', null);
        }
        probed = s.probe;

        const l = loads(s.nodes, owner);
        NAMES.forEach((n, i) => {
          const idx = s.nodes.indexOf(n);
          const c = cols[i];
          c.visible = idx >= 0;
          if (idx < 0) return e.label(`load-${n}`, null);
          const h = Math.max(0.05, l[n] * COL_H);
          c.scale.y = h;
          c.position.set((idx - (s.nodes.length - 1) / 2) * 0.9, h / 2, 0);
          tops[i].set(c.position.x, h + 0.08, 0);
          e.label(`load-${n}`, `${n}: ${l[n]}`, tops[i], { prio: 5 });
        });
        e.invalidate();
      },
    };
  },
  status: (s) => {
    const l = Object.values(loads(s.nodes, assign(s.mode, s.nodes, s.vnodes, KEYS)));
    const avg = KEYS.length / s.nodes.length;
    const m = pct(s.moved.length);
    return {
      tone: m > 50 ? 'red' : s.moved.length ? 'court' : 'mark',
      text: s.note || 'Thêm một node rồi nhìn các khoá nhảy lên: đó là khoá phải chuyển nhà. Sau đó đổi sang modulo và làm lại.',
      counters: [
        { label: 'Khoá phải chuyển', value: `${m}%`, tone: m > 50 ? 'red' : 'court' },
        { label: 'Node nặng nhất so với trung bình', value: `${(Math.max(...l) / avg).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} lần` },
        { label: 'Số node', value: String(s.nodes.length) },
      ],
    };
  },
  Actions: ({ s, set }) => {
    const why = (v: S, m: number) =>
      v.mode === 'modulo' ? `Số chia đổi nên phần dư đổi theo: ${pct(m)}% khoá có chủ mới, dù chỉ thay đúng một node.` : `Chỉ các khoá nằm ở cung của node đó đổi chủ: ${pct(m)}%. Phần còn lại đứng yên.`;
    const go = (nodes: string[]) =>
      set((v) => {
        const n = change(v, { nodes }, '');
        return { ...n, note: why(v, n.moved.length) };
      });
    const free = NAMES.find((n) => !s.nodes.includes(n));
    const last = s.nodes[s.nodes.length - 1];
    return (
      <>
        <Segmented<RingMode> label="Cách chia" value={s.mode} onChange={(mode) => set((v) => ({ ...v, mode, moved: [], probe: null, note: mode === 'modulo' ? 'Modulo: chủ của khoá là hash % số node. Tải rất đều. Giờ thử thêm một node.' : 'Vòng băm: chủ của khoá là node đầu tiên gặp theo chiều mũi tên. Giờ thử thêm một node.' }))} options={[{ value: 'ring', label: 'Vòng băm' }, { value: 'modulo', label: 'Modulo' }]} />
        <Row>
          <Btn small label="Tra một khoá" onPress={() => set((v) => {
            const probe = v.probe === null ? 41 : (v.probe + 37) % KEYS.length;
            const to = assign(v.mode, v.nodes, v.vnodes, KEYS)[probe];
            return { ...v, moved: [], probe, note: v.mode === 'ring' ? `Băm ${KEYS[probe]} ra một điểm trên vòng, đi theo chiều mũi tên, gặp điểm của node ${to} trước. Vậy node ${to} giữ khoá.` : `Băm ${KEYS[probe]} rồi lấy phần dư cho ${v.nodes.length}. Phần dư chỉ tới node ${to}. Không cần đi trên vòng.` };
          })} />
          <Btn small kind="primary" label={free ? `Thêm node ${free}` : 'Đủ 6 node'} disabled={!free} onPress={() => free && go([...s.nodes, free])} />
          <Btn small tone="red" label={`Bớt node ${last}`} disabled={s.nodes.length <= 2} onPress={() => go(s.nodes.slice(0, -1))} />
        </Row>
        {s.mode === 'ring' ? (
          <Slider label="Số node ảo cho mỗi node" min={1} max={VN} value={s.vnodes} onChange={(vnodes) => set((v) => change(v, { vnodes }, vnodes < 6 ? 'Ít điểm trên vòng thì cung dài ngắn rất lệch, nên tải lệch theo.' : 'Càng nhiều điểm rải đều, tải các node càng gần nhau.'))} />
        ) : null}
      </>
    );
  },
});
