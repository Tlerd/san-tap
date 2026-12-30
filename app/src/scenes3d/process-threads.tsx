import React from 'react';
import { Btn, Row, Segmented, Toggle } from '../ui';
import { THREE, type Paint } from './engine';
import { IO_TICKS, JOBS, cancel, count, initSched, lost, settled, step, stuck, type Cores, type Mode, type Sched } from './logic/sched';
import { defineScene } from './types';

type S = Sched & { peek: boolean };

const CORE_X = [-4.2, -2.2, -0.2, 1.8];
const slotX = (i: number) => -4.9 + i * 1.05;

function skin(obj: THREE.Object3D, mat: THREE.Material | null) {
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || m.userData.ghost) return;
    m.userData.base ??= m.material;
    m.material = mat ?? (m.userData.base as THREE.Material);
  });
}

const start = (props: Record<string, unknown>): S => ({
  ...initSched({
    cores: props.cores === 2 || props.cores === 4 ? props.cores : 1,
    mode: props.mode === 'block' ? 'block' : 'go',
    mutex: props.mutex !== false,
  }),
  peek: false,
});
const restart = (s: S, o: Partial<{ cores: Cores; mode: Mode; mutex: boolean }>): S => ({ ...initSched({ cores: s.cores, mode: s.mode, mutex: s.mutex, ...o }), peek: s.peek });

export const scene = defineScene<S>({
  model: 'process-threads',
  init: start,
  sim: { step: (s) => ({ ...s, ...step(s), peek: false }), ms: 850, settled },
  build(e) {
    e.sheet(17, 11, { y: -0.14, x: 1 });
    const must = (name: string) => {
      const o = e.node(name);
      if (!o) throw new Error(`Thiếu node ${name} trong mô hình`);
      return o;
    };
    const app = must('part:app');
    const pg = must('part:pg');
    const heap = must('part:heap');
    const lock = must('node:lock');
    const netpoller = must('part:netpoller');
    const queue = must('part:queue');
    const done = must('part:done');
    const db = must('part:db');
    const cores = [must('part:core'), must('node:core1'), must('node:core2'), must('node:core3')];
    const threads = [must('part:thread'), must('node:thread1'), must('node:thread2'), must('node:thread3')];
    const gs = [must('part:goroutine'), ...Array.from({ length: JOBS - 1 }, (_, i) => must(`node:g${i + 1}`))];
    const skins = Array.from({ length: JOBS }, (_, i) => must(`node:gskin${i}`));
    cores.forEach((c) => (c.userData.part = 'core'));
    threads.forEach((t) => (t.userData.part = 'thread'));
    gs.forEach((g, i) => {
      g.userData.part = 'goroutine';
      e.decal(`G${i + 1}`, 0.42, 'chip', { parent: g, y: 0.235, z: 0.06, flat: true });
    });
    e.decal('PostgreSQL', 0.3, 'ink', { parent: db, y: 0.47, z: 2.3, flat: true });
    e.decal('Process app Go', 0.42, 'ink', { x: -3.6, y: 0.02, z: 1.0, flat: true });

    const board = new Map<string, THREE.Mesh>();
    const write = (slot: string, text: string, p: Paint, y: number, h: number) => {
      const key = `${slot}|${text}`;
      let m = board.get(key);
      if (!m) board.set(key, (m = e.decal(text, h, p, { parent: heap, y, z: 0.14 })));
      for (const [k, other] of board) if (k.startsWith(`${slot}|`)) other.visible = false;
      m.visible = true;
    };

    const io = e.flows('io').map((p) => e.flow(p, { color: 'violet', width: 0.1, on: false }));
    const peek = e.flows('peek').map((p) => e.flow(p, { color: 'red', width: 0.09, on: false }));

    return {
      parts: { app, pg, heap, core: cores[0], thread: threads[0], goroutine: gs[0], queue, netpoller, done, db },
      view: e.narrow ? { az: 0, el: 60 } : { az: 12, el: 46 },
      quiet: e.narrow ? ['app', 'thread', 'goroutine', 'queue', 'done'] : [],
      minFocus: 3.6,
      labelAt: {
        app: new THREE.Vector3(-5.4, 0.8, 3.9),
        pg: new THREE.Vector3(7.9, 0.8, 3.9),
        heap: new THREE.Vector3(-1.2, 1.9, -3.1),
        core: new THREE.Vector3(-5.2, 0.2, -0.2),
        thread: new THREE.Vector3(-4.2, 1.4, -1.2),
        goroutine: new THREE.Vector3(-4.9, 0.3, 2.6),
        queue: new THREE.Vector3(3.3, 0.3, 2.1),
      },
      update(s, now) {
        const dur = now ? 0 : 600;
        cores.forEach((c, i) => skin(c, i < s.cores ? null : e.mat('base2')));
        threads.forEach((t, i) => {
          t.visible = i < s.cores;
          const blocked = s.gs.some((g) => g.core === i && g.st === 'wait');
          skin(t, blocked ? e.mat('red') : null);
        });
        const waiting = s.gs.map((g, i) => (g.st === 'wait' && g.core === null ? i : -1)).filter((i) => i >= 0);
        const finished = s.gs.map((g, i) => (g.st === 'done' || g.st === 'cancel' ? i : -1)).filter((i) => i >= 0);
        const ready = [...s.queue];
        s.gs.forEach((g, i) => {
          let at: { x: number; y: number; z: number; s: number };
          if (g.core !== null) at = { x: CORE_X[g.core], y: 0.42, z: -0.62, s: 1 };
          else if (g.st === 'wait') at = { x: 3.85, y: 0.18, z: -2.15 + waiting.indexOf(i) * 0.55, s: 0.56 };
          else if (g.st === 'ready') at = { x: slotX(ready.indexOf(i)), y: 0.14, z: 2.1, s: 1 };
          else at = { x: slotX(finished.indexOf(i)), y: 0.08, z: 3.75, s: 0.9 };
          if (now) {
            gs[i].position.set(at.x, at.y, at.z);
            gs[i].scale.setScalar(at.s);
          } else e.to(gs[i], at, dur);
          const paint: Paint | null = g.st === 'run' ? 'mint' : g.st === 'wait' ? (g.core === null ? 'violet' : 'red') : g.st === 'done' ? 'court' : g.st === 'cancel' ? 'base3' : null;
          skin(skins[i], paint ? e.mat(paint) : null);
        });
        io.forEach((f) => f.setOn(count(s, 'wait') > 0));
        peek.forEach((f) => f.setOn(s.peek));
        write('count', `joined = ${s.joined}`, 'chip', 1.32, 0.42);
        write('real', `đã xong ${s.finished} việc`, lost(s) > 0 ? 'red' : 'court', 0.9, 0.3);
        lock.visible = s.mutex;
        e.flag('netpoller', s.mode === 'go' ? 'Netpoller' : 'Netpoller (không dùng)');
        e.flag('heap', lost(s) > 0 ? 'Bộ nhớ: đếm thiếu' : 'Bộ nhớ chung', lost(s) > 0 ? 'red' : null);
        e.invalidate();
      },
    };
  },
  status: (s) => {
    const counters = [
      { label: 'Nhịp đã chạy', value: `${s.tick}` },
      { label: 'Việc xong', value: `${s.finished}/${JOBS}` },
      { label: 'Nhân bận', value: s.tick ? `${Math.round((s.busy / (s.tick * s.cores)) * 100)}%` : '0%' },
      { label: 'joined', value: `${s.joined}` },
    ];
    const n = (st: Sched['gs'][number]['st']) => count(s, st);
    let text: string;
    let tone: 'court' | 'mark' | 'red' = 'mark';
    if (s.peek) {
      text = 'PostgreSQL thử đọc thẳng biến của app Go: hệ điều hành chặn. Muốn lấy dữ liệu phải gửi qua mạng hoặc file.';
      tone = 'red';
    } else if (s.tick === 0 && !n('cancel')) {
      text = `${JOBS} request, mỗi cái một goroutine: tính 1 nhịp, chờ database ${IO_TICKS} nhịp, tính 1 nhịp. Bấm Chạy.`;
    } else if (n('cancel')) {
      text = `Context bị hủy: ${n('cancel')} goroutine thấy ctx.Done() và thoát, ${s.finished} việc đã xong từ trước.`;
    } else if (lost(s) > 0) {
      text = `Data race: các nhân cùng đọc joined rồi ghi đè nhau. Đã xong ${s.finished} việc mà chỉ đếm ${s.joined}.`;
      tone = 'red';
    } else if (settled(s)) {
      text = `Xong ${JOBS} việc sau ${s.tick} nhịp. ${s.mutex || s.cores > 1 ? (s.mutex ? 'Có mutex nên đếm đủ.' : 'Lần này đếm đủ, nhưng không được bảo đảm.') : 'Lần này đếm đủ, nhưng không khóa thì không được bảo đảm.'}`;
      tone = 'court';
    } else if (stuck(s) > 0) {
      text = `${stuck(s)} thread đang đứng chờ database. Còn ${n('ready')} goroutine trong hàng mà nhân không có gì để tính.`;
      tone = 'red';
    } else if (n('wait') > 0) {
      text = `${n('wait')} goroutine đang chờ ở netpoller, không giữ thread. ${n('run') ? `${n('run')} goroutine đang chạy trên nhân.` : 'Nhân đang rảnh.'}`;
      tone = 'court';
    } else text = `${n('run')} goroutine đang chạy, ${n('ready')} đang xếp hàng.`;
    return { text, tone, counters };
  },
  Actions: ({ s, set }) => (
    <>
      <Segmented<Mode> label="Khi phải chờ database" value={s.mode} onChange={(mode) => set((v) => restart(v, { mode }))} options={[{ value: 'go', label: 'Nhả thread' }, { value: 'block', label: 'Thread đứng chờ' }]} />
      <Segmented label="Số nhân" value={String(s.cores)} onChange={(x) => set((v) => restart(v, { cores: Number(x) as Cores }))} options={['1', '2', '4'].map((value) => ({ value, label: `${value} nhân` }))} />
      <Toggle label="Khóa mutex quanh joined++" value={s.mutex} onChange={(mutex) => set((v) => restart(v, { mutex }))} />
      <Row>
        <Btn small label="Hủy context" disabled={settled(s)} onPress={() => set((v) => ({ ...v, ...cancel(v), peek: false }))} />
        <Btn small label={s.peek ? 'Thôi đọc trộm' : 'Process khác đọc biến'} onPress={() => set((v) => ({ ...v, peek: !v.peek }))} />
      </Row>
    </>
  ),
});
