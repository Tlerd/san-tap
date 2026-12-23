import React from 'react';
import { Btn, Row, Segmented } from '../ui';
import { Many, THREE, V, type Engine } from './engine';
import { LEVELS, PER_LINE, humanTime, initRun, readNext, runNs, travelMs, type CacheRun } from './logic/memory';
import { defineScene } from './types';

type S = { view: 'levels' | 'lines'; level: string; reads: number; run: CacheRun };
const H = 0.56;
const sizeOf = (i: number) => ({ w: 1.3 + i * 1.05, d: 1.1 + i * 0.8 });
const yOf = (i: number) => (LEVELS.length - 1 - i) * H;

export const scene = defineScene<S>({
  init: () => ({ view: 'levels', level: 'ram', reads: 0, run: initRun(false) }),
  viewKey: (s) => s.view,
  reveal: (s) => ({ ...s, view: 'levels' }),
  build(e: Engine, start) {
    const tower = e.group();
    const lines = e.group();
    e.sheet(11, 9);
    const colors = ['ink', 'ink', 'violet', 'inkSoft', 'court', 'mint', 'base2', 'base'] as const;
    const parts: Record<string, THREE.Object3D> = {};
    const anchors: Record<string, THREE.Vector3> = {};
    const labelAt: Record<string, THREE.Vector3> = {};
    LEVELS.forEach((l, i) => {
      const { w, d } = sizeOf(i);
      const g = e.group({ parent: tower, y: yOf(i), part: l.id });
      e.box(w, H - 0.03, d, colors[i], { parent: g, r: 0.1 });
      parts[l.id] = g;
      anchors[l.id] = V(-w * 0.12, yOf(i) + H + 0.12, d / 2 - 0.2);
      // Màn hẹp: nhãn so le hai góc để không đè nhau.
      labelAt[l.id] = V(e.narrow && i % 2 ? 0.35 - w / 2 : w / 2 - 0.25, yOf(i) + H * 0.55, d / 2);
    });
    anchors.register = V(0, yOf(0) + H + 0.15, 0);

    // Bảng 64 số: mỗi hàng là một dòng cache 64 byte.
    const cells = new Many(e, e.boxGeo(0.62, 0.34, 0.62, 0.08), 64, { parent: lines });
    for (let r = 0; r < 8; r++) e.box(6.1, 0.1, 0.72, 'base', { parent: lines, x: 0.6, z: (r - 3.5) * 0.82, r: 0.04 });
    const cacheRow = [0, 1].map((k) => {
      const g = e.group({ parent: lines, x: -4.1, z: (k - 0.5) * 1.1 });
      e.box(1.5, 0.3, 0.8, 'violet', { parent: g, r: 0.06 });
      return g;
    });
    const spot = V(0, 0.9, 0);
    let reads = start.reads;
    let shown = '';

    return {
      parts,
      anchors,
      labelAt,
      view: { az: e.narrow ? 38 : 30, el: e.narrow ? 32 : 26 },
      minFocus: 3.2,
      home: (s) => (s.view === 'levels' ? new THREE.Box3(V(-4.4, 0, -3.4), V(4.8, 8 * H + 0.2, 3.4)) : new THREE.Box3(V(-5, 0, -3.4), V(3.8, 0.6, 3.4))),
      update(s) {
        tower.visible = s.view === 'levels';
        lines.visible = !tower.visible;
        LEVELS.forEach((l) => e.flag(l.id, `${e.narrow && l.id === 'dc' ? 'Datacenter' : e.narrow && l.id === 'wan' ? 'Lục địa khác' : l.name}, ${l.label}`));
        if (s.reads !== reads && tower.visible) {
          reads = s.reads;
          const i = LEVELS.findIndex((l) => l.id === s.level);
          const down = LEVELS.slice(0, i + 1).map((l) => anchors[l.id]);
          const pts = i === 0 ? [anchors.register.clone().add(V(0, 0.01, 0)), anchors.register] : [...down, ...[...down].reverse().slice(1)];
          e.clearFly('read');
          e.setTrace(pts, 0.06);
          e.fly(pts, { key: 'read', ball: true, size: 0.42, ms: travelMs(LEVELS[i].ns) });
        }
        const r = s.run;
        const last = r.i ? r.order[r.i - 1] : -1;
        for (let i = 0; i < 64; i++) {
          const res = r.result[i];
          const cached = r.cache.includes(Math.floor(i / PER_LINE));
          const [x, z] = [0.6 + ((i % PER_LINE) - 3.5) * 0.74, (Math.floor(i / PER_LINE) - 3.5) * 0.82];
          cells.set(i, x, i === last ? 0.42 : 0.27, z, res === 'hit' ? 'court' : res === 'miss' ? 'red' : cached ? 'inkSoft' : 'white');
          if (i === last) spot.set(x, 0.62, z);
        }
        cells.done(64);
        const on = lines.visible;
        cacheRow.forEach((g, k) => e.label(`cache${k}`, r.cache[k] === undefined ? 'Cache trống' : `Cache: dòng ${r.cache[k] + 1}`, g, { dy: 0.35, prio: 3, tone: 'ink' }));
        const tag = last < 0 ? '' : r.result[last] === 'hit' ? 'trúng' : 'trượt';
        if (tag !== shown || on) e.label('cell', on && tag ? tag : null, spot, { prio: 5, tone: tag === 'trúng' ? 'court' : 'red' });
        shown = tag;
        e.label('row', on ? 'RAM: mỗi hàng 64 byte' : null, V(3.2, 0.3, -3.3), { prio: 2 });
        for (const k of [0, 1]) e.labelState(`cache${k}`, { on });
      },
    };
  },
  status: (s) => {
    if (s.view === 'lines') {
      const r = s.run;
      const pct = r.i ? Math.round((r.hits / r.i) * 100) : 0;
      return {
        text: !r.i
          ? 'Cache ở đây chỉ giữ được 2 dòng. Bấm "Chạy" để đọc đủ 64 số.'
          : r.random
            ? 'Nhảy lung tung thì dòng vừa kéo về bị đẩy ra trước khi kịp dùng lại. Phần lớn lần đọc phải ra RAM.'
            : 'Trượt ở số đầu mỗi dòng, rồi 7 số sau có sẵn trong cache. Đọc tuần tự nhanh là nhờ vậy.',
        tone: r.random ? 'red' : 'court',
        counters: [
          { label: 'Trúng cache', value: `${r.hits}`, tone: 'court' },
          { label: 'Trượt ra RAM', value: `${r.misses}`, tone: 'red' },
          { label: 'Tỷ lệ trúng', value: `${pct}%` },
          { label: 'Tổng, cỡ độ lớn', value: `${runNs(r).toLocaleString('vi-VN')} ns` },
        ],
      };
    }
    const l = LEVELS.find((x) => x.id === s.level)!;
    return {
      text: s.reads ? `${l.name}: ${l.label}. Đổi 1 ns thành 1 giây thì bạn chờ ${humanTime(l.ns)}. Bóng trên hình đi theo thang log, chênh lệch thật còn lớn hơn nhiều.` : 'Chọn một tầng rồi bấm "Đọc dữ liệu". Mọi con số là cỡ độ lớn, máy của bạn sẽ khác đôi chút.',
      counters: [
        { label: 'Thời gian thật', value: l.label },
        { label: 'Nếu 1 ns là 1 giây', value: humanTime(l.ns) },
        { label: 'So với L1', value: l.ns < 1 ? 'nhanh hơn' : `${l.ns.toLocaleString('vi-VN')} lần` },
      ],
    };
  },
  sim: { step: (s) => (s.view === 'lines' ? { ...s, run: readNext(s.run) } : { ...s, reads: s.reads + 1 }), ms: 170, settled: (s) => s.view === 'levels' || s.run.i >= 64, shown: (s) => s.view === 'lines' },
  Actions: ({ s, set }) => (
    <>
      <Segmented<S['view']> label="Chọn thí nghiệm" value={s.view} onChange={(view) => set((v) => ({ ...v, view }))} options={[{ value: 'levels', label: 'Đọc ở từng tầng' }, { value: 'lines', label: 'Tuần tự hay ngẫu nhiên' }]} />
      {s.view === 'levels' ? (
        <>
          <Segmented label="Tầng cần đọc" value={s.level} onChange={(level) => set((v) => ({ ...v, level }))} options={LEVELS.map((l) => ({ value: l.id, label: l.id === 'dc' ? 'Datacenter' : l.id === 'wan' ? 'Lục địa khác' : l.name }))} />
          <Row>
            <Btn small kind="primary" label="Đọc dữ liệu" onPress={() => set((v) => ({ ...v, reads: v.reads + 1 }))} />
          </Row>
        </>
      ) : (
        <Segmented label="Thứ tự đọc" value={s.run.random ? 'r' : 's'} onChange={(o) => set((v) => ({ ...v, run: initRun(o === 'r') }))} options={[{ value: 's', label: 'Tuần tự' }, { value: 'r', label: 'Ngẫu nhiên' }]} />
      )}
    </>
  ),
});
