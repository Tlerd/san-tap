import React from 'react';
import { Segmented, Toggle, Txt } from '../ui';
import { Keyed, V, type FlowHandle, type Paint, type THREE } from './engine';
import { frameOf, settled, step, type Item, type Kind, type Link, type Loop, type Scenario } from './logic/event-loop';
import { defineScene } from './types';

type Placed = Item & { x: number; y: number; z: number; s: number };
const PAINT: Record<Kind, Paint> = { script: 'chip', call: 'court', work: 'red', task: 'ink', micro: 'violet' };
/** Góc quay kim của vòng lặp: chỉ về hàng đang được lấy. */
const AIM = { micro: 1.03, task: -0.93, paint: Math.PI / 2, idle: Math.PI };
const SCENARIOS: Scenario[] = ['order', 'await', 'block', 'push'];
const CODE: Record<Scenario, string> = {
  order: "console.log('A'); setTimeout(B, 0); Promise.resolve().then(C); console.log('D')",
  await: "log('1'); tai() { log('2'); await x; log('4') }; setTimeout(5, 0); log('3')",
  block: 'Script tính 200ms. Khách bấm nút ở mốc 10ms.',
  push: 'Server đẩy ba tin qua SSE, mỗi tin là một task. Tin tới ở 20, 40, 60ms.',
};

const start = (props: Record<string, unknown>): Loop => ({
  scenario: SCENARIOS.includes(props.scenario as Scenario) ? (props.scenario as Scenario) : 'order',
  split: props.split === true,
  heavy: props.heavy === true,
  pos: 0,
});

export const scene = defineScene<Loop>({
  model: 'event-loop',
  init: start,
  sim: { step, ms: 900, settled },
  build(e) {
    e.sheet(14, 9.4, { y: -0.13, x: 0.4, z: -0.7 });
    // Màn hẹp: cảnh rộng ngang nên cho lấp sát khung.
    if (e.narrow) e.pad = 1;
    const must = (name: string) => {
      const o = e.node(name);
      if (!o) throw new Error(`Thiếu node ${name} trong mô hình`);
      return o;
    };
    const stack = must('part:stack');
    const apis = must('part:apis');
    const micro = must('part:micro');
    const tasks = must('part:tasks');
    const loop = must('part:loop');
    const screen = must('part:screen');
    const wheel = must('node:wheel');
    const hand = must('node:hand');

    const blocks = e.group();
    const keyed = new Keyed<Placed>(
      e,
      (it, parent) => {
        const g = e.group({ parent });
        e.box(1.18, 0.44, 1.04, PAINT[it.kind], { parent: g, r: 0.1 });
        e.decal(it.label, 0.38, '#FFFFFF', { parent: g, y: 0.447, flat: true });
        return g;
      },
      blocks,
    );

    const lines = new Map<string, THREE.Mesh>();
    const write = (slot: number, text: string) => {
      const key = `${slot}|${text}`;
      let m = lines.get(key);
      if (!m && text) lines.set(key, (m = e.decal(text, 0.36, '#262244', { parent: screen, y: 2.33 - slot * 0.33, z: 0.14 })));
      for (const [k, other] of lines) if (k.startsWith(`${slot}|`)) other.visible = k === key;
    };

    const add = (channel: string, index: number, color: Paint): FlowHandle | null => {
      const pts = e.flows(channel)[index];
      return pts ? e.flow(pts, { color, width: 0.09, speed: 1.8, on: false }) : null;
    };
    const links: Record<Link, FlowHandle | null> = {
      wait: add('wait', 0, 'mark'),
      toTask: add('ready', 0, 'mark'),
      toMicro: add('ready', 1, 'violet'),
      pickMicro: add('pick', 0, 'violet'),
      pickTask: add('pick', 1, 'mark'),
      paint: add('paint', 0, 'mint'),
    };

    return {
      parts: { stack, apis, micro, tasks, loop, screen },
      view: e.narrow ? { az: 0, el: 55 } : { az: 8, el: 43 },
      quiet: e.narrow ? ['loop'] : [],
      minFocus: 3.8,
      labelAt: {
        stack: V(-4.3, 3.1, -0.6),
        apis: V(-1.8, 1.9, -3.4),
        micro: V(4.6, 0.3, -0.5),
        tasks: V(4.6, 0.3, 2.45),
        loop: V(-2.3, 0.3, 1.65),
        screen: V(4.1, 3.0, -3.0),
      },
      update(s, now) {
        const f = frameOf(s);
        const placed: Placed[] = [
          ...f.stack.map((it, i) => ({ ...it, x: -4.3, y: 0.18 + i * 0.6, z: 0.2, s: 1.35 })),
          ...f.micro.map((it, i) => ({ ...it, x: -0.55 + i * 1.3, y: 0.28, z: -0.5, s: 1 })),
          ...f.tasks.map((it, i) => ({ ...it, x: -0.55 + i * 1.3, y: 0.28, z: 1.75, s: 1 })),
          ...f.apis.map((it, i) => ({ ...it, x: -2.1 + i * 1.02, y: 0.9, z: -3.05, s: 0.82 })),
        ];
        keyed.sync(placed, (p) => p.id, (p) => ({ x: p.x, y: p.y, z: p.z, s: p.s }), { first: now, dur: 450 });
        const shown = f.log.slice(-6);
        for (let i = 0; i < 6; i++) write(i, shown[i] ?? '');
        e.to(wheel, { ry: AIM[f.from ?? 'idle'] }, now ? 0 : 400);
        const turn = -(f.clock / 200) * Math.PI * 2;
        const from = hand.rotation.z;
        e.animate(hand, 'clock', now ? 0 : 500, (k) => (hand.rotation.z = from + (turn - from) * k));
        for (const id of Object.keys(links) as Link[]) links[id]?.setOn(f.links.includes(id));
        e.flag('micro', `Microtask: ${f.micro.length}`);
        e.flag('tasks', `Hàng task: ${f.tasks.length}`);
        e.flag('apis', `Web API · ${f.clock}ms`);
        e.invalidate();
      },
    };
  },
  status: (s) => {
    const f = frameOf(s);
    const counters = [
      { label: 'Đồng hồ (ví dụ)', value: `${f.clock}ms` },
      { label: 'Lần vẽ màn hình', value: `${f.painted}` },
      { label: 'Đã in', value: f.log.length ? (s.scenario === 'order' || s.scenario === 'await' ? f.log.join(' ') : `${f.log.length} dòng`) : 'chưa' },
    ];
    if (s.scenario === 'block') counters.push({ label: 'Cú bấm chờ', value: f.clickWait === null ? '?' : `${f.clickWait}ms` });
    const red = f.stack.some((i) => i.kind === 'work') || (f.clickWait ?? 0) > 100;
    return { text: f.note, tone: red ? 'red' : settled(s) ? 'court' : 'mark', counters };
  },
  Actions: ({ s, set }) => (
    <>
      <Segmented<Scenario>
        label="Đoạn code"
        value={s.scenario}
        onChange={(scenario) => set((v) => ({ ...v, scenario, pos: 0 }))}
        options={[
          { value: 'order', label: 'Thứ tự in' },
          { value: 'await', label: 'await' },
          { value: 'block', label: 'Việc nặng' },
          { value: 'push', label: 'Tin server đẩy' },
        ]}
      />
      <Txt v="small" tone="muted">{CODE[s.scenario]}</Txt>
      {s.scenario === 'block' ? <Toggle label="Chia việc nặng thành 4 khúc bằng setTimeout" value={s.split} onChange={(split) => set((v) => ({ ...v, split, pos: 0 }))} /> : null}
      {s.scenario === 'push' ? <Toggle label="Mỗi tin xử lý nặng 60ms" value={s.heavy} onChange={(heavy) => set((v) => ({ ...v, heavy, pos: 0 }))} /> : null}
    </>
  ),
});
