import React from 'react';
import { Btn, Row, Segmented, Slider } from '../ui';
import { Keyed, Many, THREE, V, type Paint } from './engine';
import { LOAD, instancesPerZone, serving, simulate, totals, type Scaling } from './logic/cloud';
import { defineScene } from './types';

type S = { view: 'zones' | 'scale'; spread: 1 | 3; down: number | null; mode: Scaling; vms: number; hour: number };
const ZX = [-4.5, 0, 4.5];
const ZN = ['A', 'B', 'C'];
const BX = (h: number) => (h - 11.5) * 0.52;
const U = 0.42;

export const scene = defineScene<S>({
  init: () => ({ view: 'zones', spread: 1, down: null, mode: 'vm', vms: 5, hour: 24 }),
  viewKey: (s) => s.view,
  reveal: (s) => ({ ...s, view: 'zones' }),
  build(e) {
    const zones = e.group();
    const scale = e.group();
    e.sheet(16.5, 9.5);
    const region = e.group({ parent: zones, part: 'region' });
    e.box(14.6, 0.14, 7.4, 'courtSoft', { parent: region, r: 0.07 });
    const parts: Record<string, THREE.Object3D> = { region };
    const slabs: THREE.Mesh[] = [];
    const wins = new Many(e, e.boxGeo(0.34, 0.2, 0.05, 0.01), 40, { parent: zones, shadow: false });
    ZX.forEach((x, i) => {
      const g = e.group({ parent: zones, x, y: 0.14, part: `az-${i}` });
      parts[`az-${i}`] = g;
      slabs.push(e.box(3.9, 0.12, 6.2, 'base', { parent: g, r: 0.05 }));
      // Máy phát điện riêng của zone.
      e.box(0.8, 0.5, 0.6, 'base3', { parent: g, x: 1.25, y: 0.12, z: -2.5, r: 0.05 });
      e.cyl(0.09, 0.45, 'chip', { parent: g, x: 1.4, y: 0.6, z: -2.5 });
      if (i > 0) {
        e.box(3, 2, 2.6, 'base2', { parent: g, y: 0.12, z: -0.6, r: 0.06 });
        e.box(0.7, 0.24, 0.6, 'base3', { parent: g, x: -0.7, y: 2.12, z: -0.8, r: 0.04 });
        e.box(0.7, 0.24, 0.6, 'base3', { parent: g, x: 0.5, y: 2.12, z: -0.8, r: 0.04 });
      }
    });
    // Toà nhà zone A cắt mở: thấy rack bên trong.
    const building = e.group({ parent: parts['az-0'], y: 0.12, z: -0.6, part: 'building' });
    e.box(3, 0.08, 2.6, 'white', { parent: building, r: 0.02 });
    e.box(3, 2, 0.1, 'base2', { parent: building, z: -1.28, r: 0.02 });
    e.box(0.1, 2, 2.6, 'base2', { parent: building, x: -1.48, r: 0.02 });
    const units = new Many(e, e.boxGeo(0.6, 0.13, 0.7, 0.02), 24, { parent: building });
    let k = 0;
    const racks = [-0.85, 0, 0.85].map((x, r) => {
      const g = e.group({ parent: building, x, y: 0.08, z: -0.6, part: r === 1 ? 'rack' : undefined });
      for (const dx of [-0.34, 0.34]) for (const dz of [-0.36, 0.36]) e.box(0.05, 1.7, 0.05, 'chip', { parent: g, x: dx, z: dz, r: 0.01 });
      e.box(0.74, 0.05, 0.78, 'chip', { parent: g, y: 1.7, r: 0.01 });
      for (let u = 0; u < 8; u++) if (!(r === 1 && u === 3)) units.set(k++, x, 0.08 + 0.14 + u * 0.195, -0.6, u % 3 === 2 ? 'violet' : 'base3');
      return g;
    });
    units.done(k);
    parts.building = building;
    parts.rack = racks[1];
    const server = e.group({ parent: racks[1], y: 0.66, z: 0.62, part: 'server' });
    e.box(0.6, 0.03, 0.8, 'base3', { parent: server, r: 0.005 });
    for (const x of [-0.29, 0.29]) e.box(0.02, 0.09, 0.8, 'base3', { parent: server, x, y: 0.03, r: 0.004 });
    e.box(0.6, 0.09, 0.02, 'violet', { parent: server, y: 0.03, z: 0.39, r: 0.004 });
    for (let i = 0; i < 4; i++) e.box(0.02, 0.07, 0.22, 'mint', { parent: server, x: -0.22 + i * 0.035, y: 0.03, z: -0.22, r: 0.004 });
    const cpu = e.group({ parent: server, x: 0.12, y: 0.03, z: -0.2, part: 'cpu' });
    e.box(0.2, 0.02, 0.2, 'board', { parent: cpu, r: 0.004 });
    e.box(0.15, 0.03, 0.15, 'white', { parent: cpu, y: 0.02, r: 0.008 });
    const vm = e.group({ parent: server, y: 0.03, z: 0.16, part: 'vm' });
    e.box(0.5, 0.02, 0.26, 'ink', { parent: vm, r: 0.004 });
    for (const x of [-0.16, 0, 0.16]) {
      e.box(0.13, 0.13, 0.2, 'violet', { parent: vm, x, y: 0.02, alpha: 0.4, r: 0.01 });
      for (const z of [-0.045, 0.045]) e.box(0.07, 0.06, 0.06, x === 0 ? 'mark' : 'court', { parent: vm, x, y: 0.02, z, r: 0.01 });
    }
    Object.assign(parts, { server, cpu, vm });

    // Bản chạy của app đặt trước toà nhà.
    const inst = e.group({ parent: zones });
    const copies = new Keyed<{ z: number; i: number }>(e, (_, parent) => {
      const g = e.group({ parent });
      e.box(0.72, 0.6, 0.72, 'court', { parent: g, r: 0.12 });
      e.decal('App', 0.28, e.c.onInk, { parent: g, y: 0.3, z: 0.37 });
      return g;
    }, inst);

    // Biểu đồ tải theo giờ.
    const load = new Many(e, e.boxGeo(0.4, 1, 0.5, 0.03), 24, { parent: scale });
    const lost = new Many(e, e.boxGeo(0.4, 1, 0.5, 0.03), 24, { parent: scale });
    const cold = new Many(e, e.boxGeo(0.4, 1, 0.5, 0.03), 24, { parent: scale });
    e.box(12.9, 0.12, 1.9, 'base', { parent: scale, y: -0.02, r: 0.04 });
    // Cột cao 0 thì thu cả bề rộng, để không còn miếng dẹt nằm lại.
    const bar = (m: Many, h: number, y: number, tall: number, p: Paint) => m.set(h, BX(h), y + tall / 2, 0, p, tall > 0 ? 1 : 0.0001, Math.max(0.0001, tall));
    const caps = Array.from({ length: 24 }, (_, h) => e.box(0.51, 1, 1.2, 'court', { parent: scale, x: BX(h), alpha: 0.24, r: 0.001 }));

    return {
      parts,
      view: e.narrow ? { az: 14, el: 44 } : { az: 16, el: 34 },
      views: { cpu: { az: 16, el: 55 }, vm: { az: 16, el: 40 }, server: { az: 20, el: 48 } },
      homeView: (s) => (s.view === 'scale' ? { az: 0, el: 20 } : e.narrow ? { az: 14, el: 44 } : { az: 16, el: 34 }),
      minFocus: 0.32,
      quiet: ['rack', 'server', 'vm', 'cpu'],
      labelAt: { region: V(6.2, 0.2, 3.6), 'az-0': V(ZX[0] - 0.9, 0.3, 3.3), 'az-1': V(ZX[1] - 0.9, 0.3, 3.3), 'az-2': V(ZX[2] - 0.9, 0.3, 3.3) },
      home: (s) => (s.view === 'zones' ? new THREE.Box3(V(-7.3, 0, -3.6), V(7.3, 2.4, 3.6)) : new THREE.Box3(V(-6.5, 0, -1), V(6.5, 9 * U, 1))),
      update(s, now) {
        zones.visible = s.view === 'zones';
        scale.visible = !zones.visible;
        const list = instancesPerZone(s.spread).flatMap((n, z) => Array.from({ length: n }, (_, i) => ({ z, i })));
        copies.sync(list, (c) => `${c.z}-${c.i}`, (c) => ({ x: ZX[c.z] - 0.95 + c.i * 0.95, y: 0.26, z: 1.45 }), {
          first: now,
          paint: (c, o) => ((o.children[0] as THREE.Mesh).material = e.mat(s.down === c.z ? 'red' : 'court')),
        });
        let w = 0;
        ZX.forEach((x, i) => {
          slabs[i].material = e.mat(s.down === i ? 'redSoft' : 'base');
          if (i > 0) for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) wins.set(w++, x - 1.04 + c * 0.52, 0.75 + r * 0.55, 0.71, s.down === i ? 'chip' : e.dark ? 'mark' : 'markSoft');
          e.flag(`az-${i}`, s.down === i ? `Zone ${ZN[i]} mất điện` : `Zone ${ZN[i]}`, s.down === i ? 'red' : null);
        });
        wins.done(w);

        const hs = simulate(s.mode, s.vms);
        const n = Math.max(1, s.hour);
        for (let h = 0; h < 24; h++) {
          const d = hs[h];
          const on = h < n;
          const ok = Math.min(d.load, d.capacity);
          bar(load, h, 0.1, on ? ok * U : 0, 'ink');
          bar(lost, h, 0.1 + ok * U, on ? d.dropped * U : 0, 'red');
          bar(cold, h, 0.1 + d.load * U, on && d.cold ? 0.14 : 0, 'mark');
          caps[h].visible = on && d.capacity > 0;
          caps[h].scale.y = Math.max(0.001, d.capacity * U);
          caps[h].position.y = 0.1 + (d.capacity * U) / 2;
        }
        [load, lost, cold].forEach((m) => m.done(24));
        const on = scale.visible;
        for (const h of [0, 6, 12, 18]) e.label(`h${h}`, on ? `${h} giờ` : null, V(BX(h), 0, 1.15), { dy: -0.1, prio: 3, tone: 'muted' });
        e.label('peak', on && n > 19 ? 'Giờ cao điểm: 19 giờ' : null, V(BX(19), 8.7 * U, 0), { prio: 4 });
      },
    };
  },
  sim: { step: (s) => (s.view === 'scale' ? { ...s, hour: s.hour >= 24 ? 1 : s.hour + 1 } : s), ms: 320, settled: (s) => s.view !== 'scale' || s.hour >= 24, shown: (s) => s.view === 'scale' },
  status: (s) => {
    if (s.view === 'zones') {
      const r = serving(s.spread, s.down);
      return {
        tone: r.up ? (s.down === null ? 'mark' : 'court') : 'red',
        text:
          s.down === null
            ? s.spread === 1
              ? 'Cả 3 bản nằm ở zone A. Rẻ và đơn giản, nhưng zone A mất điện thì sao? Tắt thử.'
              : 'Mỗi zone 2 bản, tổng 6. Bạn trả tiền gấp đôi mức cần để mất một zone vẫn đủ sức.'
            : r.up
              ? s.spread === 1
                ? `Zone ${ZN[s.down]} tắt nhưng app không nằm ở đó, nên không sao. Lần này là may.`
                : `Zone ${ZN[s.down]} tắt, còn ${r.alive} bản ở hai zone kia. Đủ sức phục vụ, người đặt sân không biết gì.`
              : 'Mọi bản đều nằm ở zone vừa tắt. App chết hẳn cho tới khi zone sống lại.',
        counters: [
          { label: 'Bản còn chạy (ví dụ)', value: `${r.alive}`, tone: r.up ? 'court' : 'red' },
          { label: 'Bản cần để gánh tải', value: '3' },
          { label: 'Sức phục vụ', value: `${r.pctCapacity}%`, tone: r.up ? 'court' : 'red' },
        ],
      };
    }
    const t = totals(simulate(s.mode, s.vms).slice(0, s.hour));
    return {
      tone: t.dropped ? 'red' : 'court',
      text:
        s.mode === 'vm'
          ? t.dropped
            ? `${s.vms} máy chạy suốt ngày, đêm thì rảnh mà giờ cao điểm vẫn thiếu. Phần đỏ là tải bị từ chối.`
            : `${s.vms} máy đủ cho giờ cao điểm. Đổi lại, phần xanh trống phía trên là tiền trả cho máy ngồi chơi.`
          : 'Số bản chạy bám theo tải, đêm về 0. Mỗi vạch vàng là một đợt cold start: người đầu tiên phải chờ bản mới khởi động.',
      counters: [
        { label: 'Giờ máy phải trả', value: String(t.paid) },
        { label: 'Giờ máy ngồi chơi', value: String(t.idle), tone: t.idle ? 'mark' : 'court' },
        { label: 'Lần cold start', value: String(t.cold), tone: t.cold ? 'mark' : undefined },
        { label: 'Phần tải bị từ chối', value: String(t.dropped), tone: t.dropped ? 'red' : 'court' },
      ],
    };
  },
  Actions: ({ s, set }) => (
    <>
      <Segmented<S['view']> label="Chọn thí nghiệm" value={s.view} onChange={(view) => set((v) => ({ ...v, view }))} options={[{ value: 'zones', label: 'Mất một zone' }, { value: 'scale', label: 'Máy ảo hay serverless' }]} />
      {s.view === 'zones' ? (
        <>
          <Segmented label="Triển khai" value={String(s.spread)} onChange={(n) => set((v) => ({ ...v, spread: Number(n) as 1 | 3 }))} options={[{ value: '1', label: 'Chỉ zone A' }, { value: '3', label: 'Rải 3 zone' }]} />
          <Row>
            {ZN.map((n, i) => (
              <Btn key={n} small tone={s.down === i ? 'court' : 'red'} label={s.down === i ? `Bật lại zone ${n}` : `Tắt zone ${n}`} onPress={() => set((v) => ({ ...v, down: v.down === i ? null : i }))} />
            ))}
          </Row>
        </>
      ) : (
        <>
          <Segmented<Scaling> label="Cách chạy" value={s.mode} onChange={(mode) => set((v) => ({ ...v, mode }))} options={[{ value: 'vm', label: 'Máy ảo luôn chạy' }, { value: 'serverless', label: 'Serverless' }]} />
          {s.mode === 'vm' ? <Slider label="Số máy ảo" min={1} max={Math.max(...LOAD)} value={s.vms} onChange={(vms) => set((v) => ({ ...v, vms }))} /> : null}
        </>
      )}
    </>
  ),
});
