import React, { useState } from 'react';
import { Segmented, Toggle } from '../ui';
import { V, type Paint, type THREE } from './engine';
import { MODES, MODE_LIST, frameOf, fresh, initial, type Block, type Mode, type State, type Tone, type Wire } from './logic/object-blocks.ts';
import { defineScene } from './types';

const WIRES: Wire[] = ['call', 'to0', 'to1', 'to2', 'make', 'bypass'];
/** Khối nào thuộc bộ phận nào, lấy từ node nào và đặt chữ ở đâu. */
const BLOCKS: Record<Block, { part: string; node: string; at: [number, number, number] }> = {
  caller: { part: 'caller', node: 'part:caller', at: [-4.6, 1.7, -0.5] },
  port: { part: 'port', node: 'part:port', at: [-1.6, 1.25, -0.8] },
  mod0: { part: 'impl', node: 'node:mod0', at: [2.6, 1.3, -2.7] },
  mod1: { part: 'impl', node: 'node:mod1', at: [2.6, 1.9, -0.4] },
  mod2: { part: 'impl', node: 'node:mod2', at: [2.6, 1.2, 2.8] },
  data: { part: 'data', node: 'node:fields', at: [2.5, 0.2, 1.7] },
  cage: { part: 'shell', node: 'node:cage', at: [3.7, 1.9, 1.6] },
  gate0: { part: 'wrapper', node: 'node:gate0', at: [-0.6, 1.6, 0.7] },
  gate1: { part: 'wrapper', node: 'node:gate1', at: [0.8, 1.6, -0.7] },
  adapter: { part: 'adapter', node: 'node:adapter', at: [0.6, 1.2, 0.4] },
  factory: { part: 'factory', node: 'node:factory', at: [-1.6, 1.8, -3] },
};
const REVEAL: Record<string, Mode> = { data: 'encapsulation', shell: 'encapsulation', wrapper: 'decorator', adapter: 'adapter', factory: 'factory' };

function Actions({ s, set }: { s: State; set: (f: (v: State) => State) => void }) {
  const [other, setOther] = useState(false);
  const d = MODES[s.mode];
  return (
    <>
      <Segmented label={d.choose} value={String(s.pick < d.picks.length ? s.pick : 0)} onChange={(p) => set((v) => ({ ...v, pick: Number(p) }))} options={d.picks.map((label, i) => ({ value: String(i), label }))} />
      {d.toggle ? <Toggle label={d.toggle} value={s.on} onChange={(on) => set((v) => ({ ...v, on }))} /> : null}
      <Toggle label={`Đang xem: ${d.label}. Đổi sang ý khác`} value={other} onChange={setOther} />
      {other ? <Segmented<Mode> label="Ý đang xem" value={s.mode} onChange={(mode) => set(() => fresh(mode))} options={MODE_LIST.map((value) => ({ value, label: MODES[value].label }))} /> : null}
    </>
  );
}

export const scene = defineScene<State>({
  model: 'object-blocks',
  init: initial,
  viewKey: (s) => s.mode,
  reveal: (s, id) => {
    const mode = REVEAL[id];
    if (!mode) return s;
    const f = frameOf(s).blocks;
    const there = Object.entries(BLOCKS).some(([k, b]) => b.part === id && f[k as Block] !== undefined);
    return there ? s : fresh(mode);
  },
  build(e) {
    e.sheet(12, 9, { y: -0.06 });
    const must = (name: string) => {
      const o = e.node(name);
      if (!o) throw new Error(`Thiếu node ${name} trong mô hình`);
      return o;
    };
    const tint = (o: THREE.Object3D, p: Paint | null) =>
      o.traverse((ch) => {
        const m = ch as THREE.Mesh;
        if (!m.isMesh) return;
        m.userData.orig ??= m.material;
        m.material = p ? e.mat(p) : (m.userData.orig as THREE.Material);
      });

    const objs = Object.fromEntries(Object.entries(BLOCKS).map(([k, b]) => [k, must(b.node)])) as Record<Block, THREE.Object3D>;
    const faces = [0, 1, 2].map((i) => must(`node:face${i}`));
    const wires = Object.fromEntries(
      WIRES.map((w) => [w, { cable: must(`trace:${w}:0`), flows: e.flows(w).map((pts) => e.flow(pts, { color: 'mark', width: 0.09, speed: 1.6, on: false })) }]),
    ) as Record<Wire, { cable: THREE.Object3D; flows: ReturnType<typeof e.flow>[] }>;

    return {
      parts: { caller: must('part:caller'), port: must('part:port'), impl: must('part:impl'), data: must('part:data'), shell: must('part:shell'), wrapper: must('part:wrapper'), adapter: must('part:adapter'), factory: must('part:factory') },
      // Chữ trên khối đổi theo ý đang xem, nên nhãn cố định chỉ hiện khi soi bộ phận.
      quiet: ['caller', 'port', 'impl', 'data', 'shell', 'wrapper', 'adapter', 'factory'],
      view: { az: e.narrow ? 6 : 12, el: 52 },
      minFocus: 4,
      home: () => e.boxOf(...Object.values(objs)),
      update(s) {
        const f = frameOf(s);
        for (const [key, b] of Object.entries(BLOCKS) as [Block, (typeof BLOCKS)[Block]][]) {
          const v = f.blocks[key];
          const [text, tone]: [string, Tone] = v === undefined ? ['', 'plain'] : typeof v === 'string' ? [v, 'plain'] : v;
          const o = objs[key];
          o.visible = v !== undefined;
          if (!text) e.label(`b:${key}`, null);
          else e.label(`b:${key}`, text, V(...b.at), { tone, prio: key === 'caller' || key === 'port' ? 7 : 5, part: b.part });
          const paint = tone === 'red' ? 'red' : tone === 'mark' ? 'mark' : null;
          if (key === 'gate0' || key === 'gate1' || key === 'data') tint(o, paint);
          if (key.startsWith('mod')) {
            const i = Number(key.slice(3));
            tint(faces[i], paint);
            e.to(o, { y: f.lift?.includes(i) ? 0.35 : 0 }, 350);
          }
        }
        for (const w of WIRES) {
          wires[w].cable.visible = f.cables.includes(w);
          for (const h of wires[w].flows) {
            h.setOn(f.wires.includes(w));
            h.setColor(f.tone === 'red' ? 'red' : 'mark');
          }
        }
        e.invalidate();
      },
    };
  },
  status: (s) => {
    const f = frameOf(s);
    return { text: f.text, tone: f.tone, counters: f.counters };
  },
  Actions,
});
