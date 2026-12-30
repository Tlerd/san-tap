import React from 'react';
import { Btn, Row, Segmented } from '../ui';
import { Many, THREE, V, type Engine, type FlowHandle } from './engine';
import { LEVELS, PER_LINE, humanTime, initRun, readNext, runNs, travelMs, type CacheRun } from './logic/memory';
import { cacheBusProfile, towerHopProfiles } from './logic/memory-flow';
import { defineScene } from './types';

type S = { view: 'levels' | 'lines'; level: string; reads: number; run: CacheRun };
const H = 0.58;
const sizeOf = (i: number) => ({ w: 1.42 + i * 1.04, d: 1.2 + i * 0.78 });
const yOf = (i: number) => (LEVELS.length - 1 - i) * H;

export const scene = defineScene<S>({
  model: 'memory-tower',
  init: (props) => {
    const view = props.view === 'lines' ? 'lines' : 'levels';
    const level = typeof props.level === 'string' && LEVELS.some((l) => l.id === props.level) ? props.level : 'ram';
    return { view, level, reads: 0, run: initRun(false) };
  },
  viewKey: (s) => s.view,
  reveal: (s) => ({ ...s, view: 'levels' }),
  build(e: Engine, start) {
    e.sheet(11.6, 9.4, { y: -0.14 });

    const must = (name: string) => {
      const o = e.node(name);
      if (!o) throw new Error(`Thiếu node ${name} trong mô hình`);
      return o;
    };

    const tower = must('node:tower');
    const lines = must('node:lines');
    const cacheBays = [must('node:cache_bay0'), must('node:cache_bay1')];

    const parts: Record<string, THREE.Object3D> = {};
    const anchors: Record<string, THREE.Vector3> = {};
    const labelAt: Record<string, THREE.Vector3> = {};
    LEVELS.forEach((l, i) => {
      const { w, d } = sizeOf(i);
      const o = must(`part:${l.id}`);
      parts[l.id] = o;
      anchors[l.id] = V(0, yOf(i) + H + 0.14, d / 2 - 0.14);
      // Màn hẹp: nhãn so le hai góc để không đè nhau.
      labelAt[l.id] = V(e.narrow && i % 2 ? 0.35 - w / 2 : w / 2 - 0.25, yOf(i) + H * 0.58, d / 2);
    });
    anchors.register = V(0, yOf(0) + H + 0.18, 0);

    // Chữ in sắc nét trên bệ thử dòng cache 64 byte.
    e.decal('RAM 64B', 0.22, 'ink', { parent: lines, x: 2.0, y: 0.08, z: -3.22, flat: true });

    // 7 chặng dòng tín hiệu nối thanh ghi xuống từng tầng tháp.
    const hopFlows: FlowHandle[][] = [];
    for (let i = 0; i < LEVELS.length - 1; i++) {
      const pts = e.flows(`hop${i}`);
      hopFlows.push(pts.map((p) => e.flow(p, { color: 'mark', width: 0.056, speed: 1.8, on: false })));
    }

    // 4 đường bus kéo dòng 64 byte từ RAM sang 2 ô cache ở chế độ thí nghiệm dòng.
    const cacheBusFlows: FlowHandle[] = e
      .flows('cachebus')
      .map((p) => e.flow(p, { color: 'red', width: 0.048, speed: 2.2, on: false }));

    // Bảng 64 số nằm trên các rãnh RAM trong `node:lines`.
    const cells = new Many(e, e.boxGeo(0.62, 0.3, 0.6, 0.08), 64, { parent: lines });
    const spot = V(0, 0.9, 0);
    let reads = start.reads;

    return {
      parts,
      anchors,
      labelAt,
      view: { az: e.narrow ? 36 : 28, el: e.narrow ? 32 : 26 },
      minFocus: 3.2,
      home: (s) =>
        s.view === 'levels'
          ? new THREE.Box3(V(-4.6, 0, -3.5), V(4.9, 8 * H + 0.25, 3.6))
          : new THREE.Box3(V(-5.3, 0, -3.5), V(4.1, 0.7, 3.5)),
      update(s) {
        tower.visible = s.view === 'levels';
        lines.visible = !tower.visible;

        LEVELS.forEach((l) =>
          e.flag(
            l.id,
            `${e.narrow && l.id === 'dc' ? 'Datacenter' : e.narrow && l.id === 'wan' ? 'Lục địa khác' : l.name}, ${l.label}`,
          ),
        );

        // Cập nhật xung tín hiệu trên cột bus trung tâm của tháp.
        const hops = towerHopProfiles(s.level, tower.visible);
        hopFlows.forEach((hs, i) => {
          const p = hops[i];
          hs.forEach((h) => {
            h.setOn(p.on);
            if (p.on) {
              h.setColor(p.color);
              h.setSpeed(p.speed);
            }
          });
        });

        if (s.reads !== reads && tower.visible) {
          reads = s.reads;
          const i = LEVELS.findIndex((l) => l.id === s.level);
          const down = LEVELS.slice(0, i + 1).map((l) => anchors[l.id]);
          const pts =
            i === 0 ? [anchors.register.clone().add(V(0, 0.01, 0)), anchors.register] : [...down, ...[...down].reverse().slice(1)];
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
          cells.set(
            i,
            x,
            i === last ? 0.44 : 0.29,
            z,
            res === 'hit' ? 'court' : res === 'miss' ? 'red' : cached ? 'inkSoft' : 'white',
          );
          if (i === last) spot.set(x, 0.68, z);
        }
        cells.done(64);

        const on = lines.visible;
        const bus = cacheBusProfile(r);
        cacheBusFlows.forEach((h) => {
          const showBus = on && bus.active;
          h.setOn(showBus);
          if (showBus) {
            h.setColor(bus.color);
            h.setSpeed(bus.speed);
          }
        });

        cacheBays.forEach((g, k) =>
          e.label(`cache${k}`, r.cache[k] === undefined ? 'Cache trống' : `Cache: dòng ${r.cache[k] + 1}`, g, {
            dy: 0.42,
            prio: 3,
            tone: 'ink',
          }),
        );
        const tag = last < 0 ? '' : r.result[last] === 'hit' ? 'trúng' : 'trượt';
        e.label('cell', on && tag ? tag : null, spot, { prio: 5, tone: tag === 'trúng' ? 'court' : 'red' });
        e.label('row', on ? 'RAM: mỗi hàng 64 byte' : null, V(3.2, 0.35, -3.3), { prio: 2 });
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
      text: s.reads
        ? `${l.name}: ${l.label}. Đổi 1 ns thành 1 giây thì bạn chờ ${humanTime(l.ns)}. Bóng trên hình đi theo thang log, chênh lệch thật còn lớn hơn nhiều.`
        : 'Chọn một tầng rồi bấm "Đọc dữ liệu". Mọi con số là cỡ độ lớn, máy của bạn sẽ khác đôi chút.',
      counters: [
        { label: 'Thời gian thật', value: l.label },
        { label: 'Nếu 1 ns là 1 giây', value: humanTime(l.ns) },
        { label: 'So với L1', value: l.ns < 1 ? 'nhanh hơn' : `${l.ns.toLocaleString('vi-VN')} lần` },
      ],
    };
  },
  sim: {
    step: (s) => (s.view === 'lines' ? { ...s, run: readNext(s.run) } : { ...s, reads: s.reads + 1 }),
    ms: 170,
    settled: (s) => s.view === 'levels' || s.run.i >= 64,
    shown: (s) => s.view === 'lines',
  },
  Actions: ({ s, set }) => (
    <>
      <Segmented<S['view']>
        label="Chọn thí nghiệm"
        value={s.view}
        onChange={(view) => set((v) => ({ ...v, view }))}
        options={[
          { value: 'levels', label: 'Đọc ở từng tầng' },
          { value: 'lines', label: 'Tuần tự hay ngẫu nhiên' },
        ]}
      />
      {s.view === 'levels' ? (
        <>
          <Segmented
            label="Tầng cần đọc"
            value={s.level}
            onChange={(level) => set((v) => ({ ...v, level }))}
            options={LEVELS.map((l) => ({
              value: l.id,
              label: l.id === 'dc' ? 'Datacenter' : l.id === 'wan' ? 'Lục địa khác' : l.name,
            }))}
          />
          <Row>
            <Btn small kind="primary" label="Đọc dữ liệu" onPress={() => set((v) => ({ ...v, reads: v.reads + 1 }))} />
          </Row>
        </>
      ) : (
        <Segmented
          label="Thứ tự đọc"
          value={s.run.random ? 'r' : 's'}
          onChange={(o) => set((v) => ({ ...v, run: initRun(o === 'r') }))}
          options={[
            { value: 's', label: 'Tuần tự' },
            { value: 'r', label: 'Ngẫu nhiên' },
          ]}
        />
      )}
    </>
  ),
});
