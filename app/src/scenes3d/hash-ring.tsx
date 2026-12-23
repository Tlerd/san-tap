import React from 'react';
import { Btn, Row, Segmented, Slider } from '../ui';
import { Many, THREE, V, type Paint } from './engine';
import { assign, buildRing, loads, movedKeys, ringPos, type RingMode } from './logic/hashring';
import { defineScene } from './types';

type S = { mode: RingMode; nodes: string[]; vnodes: number; moved: number[]; note: string };
const KEYS = Array.from({ length: 160 }, (_, i) => `san-${i + 1}`);
const NAMES = ['A', 'B', 'C', 'D', 'E', 'F'];
const R = 4.2;
const COL_H = 0.034;
const VN = 48;
const pct = (n: number) => Math.round((n / KEYS.length) * 100);
const point = (p: number, r: number) => V(Math.sin(p * Math.PI * 2) * r, 0, -Math.cos(p * Math.PI * 2) * r);

function change(s: S, next: Partial<S>, what: string): S {
  const n = { ...s, ...next };
  const moved = movedKeys(assign(s.mode, s.nodes, s.vnodes, KEYS), assign(n.mode, n.nodes, n.vnodes, KEYS));
  return { ...n, moved, note: what };
}

export const scene = defineScene<S>({
  init: (p) => ({ mode: p.mode === 'modulo' ? 'modulo' : 'ring', nodes: NAMES.slice(0, 4), vnodes: 12, moved: [], note: '' }),
  build(e) {
    const PAINT: Record<string, Paint> = { A: 'ink', B: 'court', C: 'base3', D: 'violet', E: 'mint', F: e.dark ? 'white' : 'chip' };
    e.sheet(12.5, 12.5);
    const ring = e.group({ part: 'ring' });
    const torus = new THREE.Mesh(e.geo('ring', () => new THREE.TorusGeometry(R, 0.1, 10, 96)), e.mat('base2'));
    torus.rotation.x = Math.PI / 2;
    torus.position.y = 0.12;
    torus.castShadow = true;
    ring.add(torus);
    // Chiều đi trên vòng.
    for (const p of [0.02, 0.27, 0.52, 0.77]) {
      const a = point(p, R - 0.62).setY(0.05);
      const b = point(p + 0.045, R - 0.62).setY(0.05);
      e.arrow(a, b, 'base3', 0.09, ring);
    }
    const posts = new Many(e, e.boxGeo(0.2, 0.62, 0.2, 0.05), NAMES.length * VN, { part: 'vnode' });
    const keys = new Many(e, new THREE.IcosahedronGeometry(0.5, 2), KEYS.length, { part: 'keys' });
    e.keep(keys.mesh.geometry);
    const load = e.group({ part: 'load' });
    const cols = NAMES.map((n) => e.box(0.62, 1, 0.62, PAINT[n], { parent: load, r: 0.02 }));
    const at = new Map(KEYS.map((k) => [k, ringPos(k)]));
    const tops = NAMES.map(() => V());
    return {
      parts: { ring, vnode: posts.mesh, keys: keys.mesh, load },
      view: e.narrow ? { az: 0, el: 52 } : { az: 0, el: 42 },
      labelAt: { ring: point(0.62, R - 0.2).setY(0.2), vnode: point(0.88, R).setY(0.8), keys: point(0.38, R + 0.55).setY(0.3), load: V(0, 0.1, 1.5) },
      minFocus: 5,
      update(s, now) {
        const owner = assign(s.mode, s.nodes, s.vnodes, KEYS);
        const vn = s.mode === 'ring' ? buildRing(s.nodes, s.vnodes) : [];
        vn.forEach((v, i) => {
          const p = point(v.pos, R);
          posts.set(i, p.x, 0.36, p.z, PAINT[v.node]);
        });
        posts.done(vn.length);
        posts.mesh.visible = vn.length > 0;
        const moved = new Set(s.moved);
        // Khoá vừa chuyển nhà thì nhảy lên và to hơn.
        e.animate(keys.mesh, 'keys', now ? 0 : 700, (k) => {
          KEYS.forEach((key, i) => {
            const p = point(at.get(key)!, R + 0.5 + (i % 3) * 0.27);
            const up = moved.has(i) ? k : 0;
            keys.set(i, p.x, 0.12 + up * 0.75, p.z, PAINT[owner[i] ?? 'C'], 0.2 + up * 0.1);
          });
          keys.done(KEYS.length);
        });
        const l = loads(s.nodes, owner);
        NAMES.forEach((n, i) => {
          const idx = s.nodes.indexOf(n);
          const c = cols[i];
          c.visible = idx >= 0;
          if (idx < 0) return e.label(`load-${n}`, null);
          const h = Math.max(0.05, l[n] * COL_H);
          c.scale.y = h;
          c.position.set((idx - (s.nodes.length - 1) / 2) * 0.9, h / 2, 0);
          tops[i].set(c.position.x, h, 0);
          e.label(`load-${n}`, `${n}: ${l[n]}`, tops[i], { prio: 5 });
        });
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
        <Segmented<RingMode> label="Cách chia" value={s.mode} onChange={(mode) => set((v) => ({ ...v, mode, moved: [], note: mode === 'modulo' ? 'Modulo: chủ của khoá là hash % số node. Tải rất đều. Giờ thử thêm một node.' : 'Vòng băm: chủ của khoá là node đầu tiên gặp theo chiều mũi tên. Giờ thử thêm một node.' }))} options={[{ value: 'ring', label: 'Vòng băm' }, { value: 'modulo', label: 'Modulo' }]} />
        <Row>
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
