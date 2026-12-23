import React from 'react';
import { Segmented, Toggle } from '../ui';
import { V, type THREE } from './engine';
import { CPU_MS, TASKS, speedup, wallMs, type Work } from './logic/cpu';
import { defineScene } from './types';

type S = { open: boolean; work: Work; cores: 1 | 2 | 4 };
const INNER = ['core', 'l1', 'l2', 'l3'];

export const scene = defineScene<S>({
  init: () => ({ open: false, work: 'cpu', cores: 1 }),
  viewKey: (s) => String(s.open),
  reveal: (s, id) => (INNER.includes(id) ? { ...s, open: true } : s),
  build(e) {
    e.sheet(15, 11, { y: -0.3 });
    e.box(12.4, 0.3, 8.8, 'board', { y: -0.3, r: 0.12 });
    for (const [x, z] of [[-5.8, -4], [5.8, -4], [-5.8, 4], [5.8, 4]]) e.cyl(0.16, 0.05, 'base3', { x, z });

    const cpu = e.group({ x: -1.7, z: -0.7, part: 'cpu' });
    e.box(3.3, 0.14, 3.3, 'base3', { parent: cpu, r: 0.05 });
    e.box(2.9, 0.12, 2.9, 'white', { parent: cpu, y: 0.14, r: 0.04 });
    const inner = e.group({ parent: cpu, y: 0.26 });
    const cores: THREE.Object3D[] = [];
    const first: Record<string, THREE.Object3D> = {};
    [[-0.7, -0.85], [0.7, -0.85], [-0.7, 0.85], [0.7, 0.85]].forEach(([x, z], i) => {
      const core = e.group({ parent: inner, x, z, part: 'core' });
      e.box(1.25, 0.05, 0.98, 'base2', { parent: core, r: 0.02 });
      const unit = e.group({ parent: core, part: 'core', x: -0.28, y: 0.05 });
      e.box(0.58, 0.2, 0.82, 'ink', { parent: unit, r: 0.05 });
      const l1 = e.group({ parent: core, part: 'l1', x: 0.17, y: 0.05 });
      e.box(0.2, 0.16, 0.82, 'mark', { parent: l1, r: 0.03 });
      const l2 = e.group({ parent: core, part: 'l2', x: 0.45, y: 0.05 });
      e.box(0.28, 0.12, 0.82, 'violet', { parent: l2, r: 0.03 });
      cores.push(unit.children[0]);
      if (i === 2) Object.assign(first, { core: unit, l1, l2 });
    });
    const l3 = e.group({ parent: inner, part: 'l3' });
    e.box(2.65, 0.14, 0.56, 'court', { parent: l3, r: 0.04 });
    const lid = e.group({ parent: cpu, y: 0.26 });
    e.box(2.6, 0.26, 2.6, 'base', { parent: lid, r: 0.12 });
    e.decal('CPU', 0.8, 'ink', { parent: lid, y: 0.27, z: 0.7, flat: true });

    const ram = e.group({ x: 2.15, z: -0.7, part: 'ram' });
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 0.52;
      e.box(0.26, 0.14, 3.5, 'base3', { parent: ram, x, r: 0.03 });
      e.box(0.1, 1.15, 3.2, 'violet', { parent: ram, x, y: 0.1, r: 0.03 });
      for (let k = 0; k < 5; k++) e.box(0.07, 0.62, 0.44, 'chip', { parent: ram, x: x + 0.07, y: 0.4, z: (k - 2) * 0.6, r: 0.02 });
    }

    const ssd = e.group({ x: -1.7, z: 3.1, part: 'ssd' });
    e.box(3.5, 0.1, 1.05, 'chip', { parent: ssd, y: 0.08, r: 0.03 });
    for (let i = 0; i < 2; i++) e.box(0.85, 0.12, 0.75, 'base2', { parent: ssd, x: 0.25 + i * 1, y: 0.18, r: 0.04 });
    e.box(0.5, 0.12, 0.5, 'base3', { parent: ssd, x: -0.6, y: 0.18, r: 0.04 });
    e.box(0.18, 0.24, 1.2, 'base3', { parent: ssd, x: -1.75, r: 0.03 });
    e.decal('SSD', 0.3, 'ink', { parent: ssd, x: 0.25, y: 0.31, flat: true });

    const nic = e.group({ x: 4.7, z: -2.6, part: 'nic' });
    e.box(1.9, 0.14, 1.9, 'chip', { parent: nic, r: 0.04 });
    e.box(1.4, 0.75, 1, 'base2', { parent: nic, y: 0.14, z: -0.3, r: 0.06 });
    for (const x of [-0.34, 0.34]) e.box(0.46, 0.4, 0.06, 'chip', { parent: nic, x, y: 0.28, z: 0.2, r: 0.02 });
    e.box(0.34, 0.3, 0.5, 'mark', { parent: nic, x: 0.34, y: 0.33, z: 0.45, r: 0.05 });
    e.bar(V(0.34, 0.48, 0.7), V(1.9, 0.12, 1.2), 0.13, 'base3', nic, 0.13);

    const gpu = e.group({ x: 3.1, z: 2.75, part: 'gpu' });
    e.box(4.8, 0.95, 1.7, 'base3', { parent: gpu, y: 0.1, r: 0.14 });
    for (const x of [-1.2, 1.2]) {
      e.cyl(0.66, 0.08, 'chip', { parent: gpu, x, y: 1.03 });
      for (let k = 0; k < 3; k++) e.box(1.1, 0.05, 0.16, 'base2', { parent: gpu, x, y: 1.11, r: 0.02 }).rotation.y = (k * Math.PI) / 3;
    }

    const power = e.group({ x: -4.75, z: -3, part: 'power' });
    e.box(2.1, 1.25, 1.9, 'base2', { parent: power, r: 0.1 });
    e.cyl(0.62, 0.06, 'chip', { parent: power, y: 1.23 });
    e.cyl(0.18, 0.1, 'base', { parent: power, y: 1.25 });

    // Đường dẫn trên bo mạch.
    const wire = (pts: [number, number][]) => pts.slice(1).forEach((p, i) => e.bar(V(pts[i][0], 0.015, pts[i][1]), V(p[0], 0.015, p[1]), 0.09, 'mint', undefined, 0.03));
    for (const d of [-0.5, 0, 0.5]) wire([[0, -0.7 + d], [1.2, -0.7 + d]]);
    for (const d of [-0.25, 0.1]) wire([[-1.7 + d, 1], [-1.7 + d, 2.6]]);
    wire([[0, -1.9], [0.7, -2.95], [3.8, -2.95]]);
    wire([[0, 0.6], [0.6, 1.5], [2, 1.5], [2, 2]]);
    wire([[-4.7, -2], [-4.7, -0.7], [-3.3, -0.7]]);

    return {
      parts: { cpu, ram, ssd, nic, gpu, power, l3, ...first },
      view: e.narrow ? { az: 28, el: 52 } : { az: 22, el: 42 },
      minFocus: 2.6,
      labelAt: { cpu: V(-3.1, 0.35, -2.35), ssd: V(-3.3, 0.35, 3.1) },
      update(s, now) {
        const dur = now ? 0 : 700;
        inner.visible = true;
        e.to(lid, s.open ? { x: -2.95, y: 0.02, z: 1.2 } : { x: 0, y: 0.26, z: 0 }, dur, () => {
          inner.visible = s.open;
          e.invalidate();
        });
        cores.forEach((m, i) => ((m as THREE.Mesh).material = e.mat(i < s.cores ? 'ink' : 'base3')));
        e.invalidate();
      },
    };
  },
  status: (s) => {
    const x = speedup(s.work, s.cores);
    return {
      text:
        s.work === 'cpu'
          ? s.cores === 1
            ? `Việc tính toán giữ nhân suốt ${CPU_MS.cpu} ms. Một nhân phải làm lần lượt cả ${TASKS} việc. Thử thêm nhân.`
            : `Việc tính toán giữ nhân suốt 100 ms. Chia cho ${s.cores} nhân thì nhanh gấp ${x} lần.`
          : `Mỗi việc chỉ tính ${CPU_MS.io} ms rồi chờ database 95 ms. Một nhân đã lo được cả ${TASKS} việc, nên thêm nhân gần như không nhanh hơn.`,
      tone: s.work === 'io' && s.cores > 1 ? 'mark' : 'court',
      counters: [
        { label: `${TASKS} việc xong sau`, value: `${wallMs(s.work, s.cores)} ms` },
        { label: 'Nhanh hơn 1 nhân', value: `${x.toLocaleString('vi-VN', { maximumFractionDigits: 2 })} lần` },
      ],
    };
  },
  Actions: ({ s, set }) => (
    <>
      <Toggle label="Mở nắp CPU để thấy nhân và cache" value={s.open} onChange={(open) => set((v) => ({ ...v, open }))} />
      <Segmented<Work> label="Loại việc" value={s.work} onChange={(work) => set((v) => ({ ...v, work }))} options={[{ value: 'cpu', label: 'Tính toán' }, { value: 'io', label: 'Chờ database' }]} />
      <Segmented label="Số nhân dùng" value={String(s.cores)} onChange={(n) => set((v) => ({ ...v, open: true, cores: Number(n) as S['cores'] }))} options={['1', '2', '4'].map((value) => ({ value, label: `${value} nhân` }))} />
    </>
  ),
});
