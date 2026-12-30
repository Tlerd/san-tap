import React from 'react';
import { Segmented, Toggle } from '../ui';
import { V, type Paint, type THREE } from './engine';
import {
  ARRAY, BITS, EDGES, HASH_KEYS, KINDS, SET_BITS, SORTED, TREE_KEYS,
  bucketOf, initial, settled, status, step, trace, type Kind, type N, type Query, type State,
} from './logic/data-structures.ts';
import { defineScene } from './types';

type StationId = Exclude<Kind, 'binary'>;
const stationOf = (k: Kind): StationId => (k === 'binary' ? 'array' : k);
const PEOPLE: [number, number][] = [[-4, 0], [-2.4, -1.5], [-2.4, 1.5], [-0.8, -2.2], [-0.8, -0.6], [-0.8, 1.5], [0.9, -1.4], [0.9, 1.5], [2.6, -1.4], [2.6, 1.5], [4.2, -1.4], [4.2, 1]];

const balancedAt = (r: number): [number, number] => {
  const level = r === 7 ? 0 : r % 8 === 3 ? 1 : r % 4 === 1 ? 2 : 3;
  return [(r - 7) * 0.66, -2 + level * 1.35];
};
const skewedAt = (r: number): [number, number] => [(r - 7) * 0.68, (r - 7) * 0.52];

export const scene = defineScene<State>({
  model: 'data-structures',
  init: initial,
  viewKey: (s) => `${stationOf(s.kind)}${s.kind === 'tree' || s.kind === 'hash' ? s.worst : ''}`,
  reveal: (s, id) => (stationOf(s.kind) === id ? s : { ...s, kind: id as Kind, i: 0 }),
  sim: { step, ms: 650, settled },
  build(e) {
    e.sheet(13, 11, { y: -0.02 });
    const must = (name: string) => {
      const o = e.node(name);
      if (!o) throw new Error(`Thiếu node ${name} trong mô hình`);
      return o;
    };
    const tint = (o: THREE.Object3D, p: Paint | null) =>
      o.traverse((ch) => {
        const m = ch as THREE.Mesh;
        if (!m.isMesh || m.userData.ghost) return;
        m.userData.orig ??= m.material;
        m.material = p ? e.mat(p) : (m.userData.orig as THREE.Material);
      });
    const flat = (text: string, h: number, parent: THREE.Object3D, y: number, z = 0, paint: Paint = 'ink') =>
      e.decal(text, h, paint, { parent, y, z, flat: true });

    const parts = { array: must('part:array'), hash: must('part:hash'), tree: must('part:tree'), graph: must('part:graph'), bloom: must('part:bloom') };

    const cells = ARRAY.map((_, i) => must(`node:a${i}`));
    const plain = cells.map((c, i) => flat(String(ARRAY[i]), 0.42, c, 0.63));
    const sorted = cells.map((c, i) => flat(String(SORTED[i]), 0.42, c, 0.63));

    const items = HASH_KEYS.map((k, i) => {
      const n = must(`node:h${i}`);
      flat(String(k), 0.4, n, 0.37);
      return n;
    });
    const trays = Array.from({ length: 8 }, (_, b) => {
      const n = must(`node:b${b}`);
      e.decal(`ô ${b}`, 0.46, 'ink', { parent: n, y: 0.75, z: -0.95 });
      return n;
    });
    const hashFlows = e.flows('hash').map((pts) => e.flow(pts, { color: 'mark', width: 0.07, on: false }));

    const nodes = TREE_KEYS.map((k, i) => {
      const n = must(`node:t${i}`);
      const face = must(`node:tf${i}`);
      flat(String(k), 0.4, face, 0.23);
      return { n, face };
    });
    const link = (a: [number, number], b: [number, number], g: THREE.Object3D) => e.bar(V(a[0], 0.04, a[1]), V(b[0], 0.04, b[1]), 0.08, 'base3', g);
    const balanced = e.group({ parent: parts.tree });
    const skewed = e.group({ parent: parts.tree });
    for (const [p, a, b] of [[7, 3, 11], [3, 1, 5], [11, 9, 13], [1, 0, 2], [5, 4, 6], [9, 8, 10], [13, 12, 14]]) {
      link(balancedAt(p), balancedAt(a), balanced);
      link(balancedAt(p), balancedAt(b), balanced);
    }
    for (let i = 1; i < 15; i++) link(skewedAt(i - 1), skewedAt(i), skewed);

    const people = PEOPLE.map(([x, z], i) => {
      const n = must(`node:g${i}`);
      n.position.set(x, 0, z);
      flat(String(i), 0.46, n, 0.03, 0.72);
      return must(`node:gf${i}`);
    });
    for (const [a, b] of EDGES) link(PEOPLE[a], PEOPLE[b], parts.graph);

    const bits = Array.from({ length: BITS }, (_, i) => {
      const sw = must(`node:s${i}`);
      const face = must(`node:sf${i}`);
      const one = SET_BITS.has(i);
      flat(one ? '1' : '0', 0.34, face, 0.23, 0, one ? 'white' : 'ink');
      e.decal(String(i), 0.22, 'white', { parent: sw, y: 0.12, z: 0.62, flat: true });
      face.position.y = one ? 0.18 : 0.06;
      return face;
    });

    let shown = '';
    return {
      parts,
      view: { az: 0, el: 56 },
      home: (s) => e.boxOf(parts[stationOf(s.kind)]),
      labelAt: { array: V(0, 0.9, -1.8), hash: V(-2.6, 1.6, -3.35), tree: V(-3.6, 0.6, -2.4), graph: V(-3.6, 0.9, -2.2), bloom: V(0, 0.5, -2) },
      update(s) {
        const t = trace(s);
        const seen = t.visits.slice(0, s.i);
        const last = seen[seen.length - 1];
        const done = s.i >= t.visits.length;
        const paintOf = (id: number): Paint | null => (!seen.includes(id) ? null : done && t.found && id === last ? 'mint' : id === last ? 'mark' : 'violet');
        for (const [id, o] of Object.entries(parts)) o.visible = id === stationOf(s.kind);

        cells.forEach((c, i) => {
          const p = s.kind === 'array' || s.kind === 'binary' ? paintOf(i) : null;
          tint(c, p);
          e.to(c, { y: p && i === last ? 0.42 : 0.16 }, 220);
          plain[i].visible = s.kind !== 'binary';
          sorted[i].visible = s.kind === 'binary';
        });

        const chain = new Array<number>(8).fill(0);
        items.forEach((n, i) => {
          const b = bucketOf(HASH_KEYS[i], s.worst);
          const k = chain[b]++;
          e.to(n, { x: (b - 3.5) * 1.12, y: 0.14, z: -1.9 + k * 0.56 }, 500);
          tint(n, s.kind === 'hash' ? paintOf(i) : null);
        });
        const target = typeof t.target === 'number' ? bucketOf(t.target, s.worst) : -1;
        trays.forEach((n, b) => tint(n, s.kind === 'hash' && s.i > 0 && b === target ? 'mark' : null));
        hashFlows.forEach((f, b) => f.setOn(s.kind === 'hash' && s.i > 0 && b === target));

        nodes.forEach(({ n, face }, i) => {
          const [x, z] = s.worst ? skewedAt(i) : balancedAt(i);
          e.to(n, { x, z }, 500);
          tint(face, s.kind === 'tree' ? paintOf(i) : null);
        });
        balanced.visible = !s.worst;
        skewed.visible = s.worst;

        people.forEach((face, i) => tint(face, s.kind === 'graph' ? paintOf(i) : null));
        bits.forEach((face, i) => {
          const asked = s.kind === 'bloom' && seen.includes(i);
          tint(face, asked ? (SET_BITS.has(i) ? 'mark' : 'red') : SET_BITS.has(i) ? 'ink' : null);
        });

        const key = stationOf(s.kind);
        if (key !== shown) {
          shown = key;
          e.fitLight(e.boxOf(parts[key]));
        }
        e.invalidate();
      },
    };
  },
  status,
  Actions: ({ s, set }) => (
    <>
      <Segmented<Kind> label="Cấu trúc" value={s.kind} onChange={(kind) => set((v) => ({ ...v, kind, query: kind === 'bloom' || v.query !== 'false' ? v.query : 'miss', i: 0 }))} options={KINDS} />
      <Segmented<Query>
        label="Tìm gì"
        value={s.query}
        onChange={(query) => set((v) => ({ ...v, query, i: 0 }))}
        options={
          s.kind === 'bloom'
            ? [{ value: 'hit', label: 'An (đã thêm)' }, { value: 'miss', label: 'Dũng (chưa)' }, { value: 'false', label: 'Hà (chưa)' }]
            : [{ value: 'hit', label: 'Thứ có trong đó' }, { value: 'miss', label: 'Thứ không có' }]
        }
      />
      {s.kind === 'hash' || s.kind === 'tree' ? (
        <Toggle label={s.kind === 'hash' ? 'Hàm băm tệ: khóa nào cũng vào ô 3' : 'Cây lệch: thêm khóa theo thứ tự tăng dần'} value={s.worst} onChange={(worst) => set((v) => ({ ...v, worst, i: 0 }))} />
      ) : null}
      <Segmented label="Cỡ dữ liệu n để ước tính" value={String(s.n)} onChange={(n) => set((v) => ({ ...v, n: Number(n) as N }))} options={[{ value: '16', label: 'n = 16' }, { value: '1000', label: '1.000' }, { value: '1000000', label: '1 triệu' }]} />
    </>
  ),
});
