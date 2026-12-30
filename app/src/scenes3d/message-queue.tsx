import React from 'react';
import { Segmented, Slider, Toggle } from '../ui';
import { V, type FlowHandle, type Paint, type THREE } from './engine';
import { COURTS, mqDefaults, mqLag, mqRun, mqSettled, mqStep, type MqMode, type MqState, type Msg } from './logic/message-queue';
import { defineScene } from './types';

const MODES: { value: MqMode; label: string }[] = [
  { value: 'log', label: 'Luồng tin' },
  { value: 'order', label: 'Thứ tự' },
  { value: 'load', label: 'Lag' },
  { value: 'replay', label: 'Phát lại' },
  { value: 'dedupe', label: 'Tin trùng' },
  { value: 'outbox', label: 'Outbox' },
];
const LANES = [-1.8, 0, 1.8];
const SLOTS = 6;
const COURT_PAINT: Paint[] = ['violet', 'court', 'mark'];
const slotX = (k: number) => 2.45 - k * 1.02;

function init(props: Record<string, unknown>): MqState {
  const s: MqState = { ...mqDefaults };
  for (const k of Object.keys(mqDefaults) as (keyof MqState)[]) {
    if (k in props && typeof props[k] === typeof s[k]) (s as Record<string, unknown>)[k] = props[k];
  }
  return s;
}

export const scene = defineScene<MqState>({
  model: 'message-queue',
  init,
  sim: { step: mqStep, ms: 1100, settled: mqSettled },
  viewKey: (s) => `${s.mode}${s.groups}${s.consumers === 4}`,
  build(e) {
    e.sheet(15, 11, { y: -0.005 });
    const must = (name: string) => {
      const o = e.node(name);
      if (!o) throw new Error(`Thiếu node ${name} trong mô hình`);
      return o;
    };
    const parts = {
      producer: must('part:producer'), database: must('part:database'), outbox: must('part:outbox'), relay: must('part:relay'),
      partition: must('part:partition'), consumer: must('part:consumer'), group2: must('part:group2'), dlq: must('part:dlq'),
    };
    const workers = [0, 1, 2, 3].map((i) => must(`node:consumer${i}`));
    const head = must('node:relay_head');

    // Ô chứa tin trên băng chuyền: khối hộp và nhãn in trên mặt, tạo sẵn rồi chỉ đổi.
    const slots = LANES.map((z) =>
      Array.from({ length: SLOTS }, (_, k) => {
        const g = e.group({ x: slotX(k), y: 0.5, z, part: 'partition' });
        const body = e.box(0.78, 0.46, 0.82, 'violet', { parent: g, r: 0.08 });
        const decals = new Map<string, THREE.Mesh>();
        g.visible = false;
        return { g, body, decals };
      }),
    );
    const pin = (p: Paint) => {
      const g = e.group();
      const cone = e.cyl(0.02, 0.42, p, { top: 0.19, seg: 16, parent: g });
      cone.castShadow = false;
      e.ball(0.13, p, { parent: g, y: 0.5 });
      return g;
    };
    const pinsA = LANES.map(() => pin('red'));
    const pinsB = LANES.map(() => pin('violet'));
    const waiting = e.group({ part: 'outbox' });
    e.box(0.8, 0.16, 0.6, 'mark', { parent: waiting, x: -4, y: 0.16, z: 2.7, r: 0.04 });

    const flow = (channel: string, color: Paint) => e.flows(channel).map((pts) => e.flow(pts, { color, on: false, speed: 2, width: 0.06 }));
    const fin = flow('in', 'mark');
    const fout = flow('out', 'court');
    const frelay = flow('relay', 'violet');
    const freport = flow('report', 'violet');
    const all: FlowHandle[] = [...fin, ...fout, ...frelay, ...freport];
    let timer: ReturnType<typeof setTimeout> | undefined;
    const pulse = (on: (FlowHandle | undefined)[]) => {
      clearTimeout(timer);
      for (const h of all) h.setOn(on.includes(h));
      // Hết tin chạy thì tắt, để cảnh không vẽ mãi.
      if (e.motion) timer = setTimeout(() => all.forEach((h) => h.setOn(false)), 1800);
    };
    let prev = { t: 0, key: '', made: 0, len: [0, 0, 0], a: [0, 0, 0], b: [0, 0, 0] };

    const visibleParts = () => Object.values(parts).filter((o) => o.visible);

    return {
      parts,
      view: e.narrow ? { az: 4, el: 60 } : { az: 12, el: 48 },
      minFocus: 3,
      home: () => e.boxOf(...visibleParts(), ...workers.filter((w) => w.visible)),
      update(s) {
        const r = mqRun(s);
        const outbox = s.mode === 'outbox';
        parts.database.visible = parts.outbox.visible = parts.relay.visible = outbox;
        parts.group2.visible = s.mode === 'replay' || (s.mode === 'log' && s.groups === 2);
        parts.dlq.visible = s.mode === 'log';
        const wire = (name: string, on: boolean) => {
          const o = e.node(`trace:${name}`);
          if (o) o.visible = on;
        };
        wire('relay:0', outbox);
        wire('relay:1', outbox);
        wire('report:0', parts.group2.visible);
        wire('dlq:0', parts.dlq.visible);
        waiting.visible = outbox && s.outbox && r.pending !== null;
        head.rotation.y = outbox && r.phase === 2 ? 0.9 : 0;
        const n = s.mode === 'load' ? s.consumers : 3;
        workers.forEach((w, i) => (w.visible = i < n));

        LANES.forEach((z, l) => {
          const lane: Msg[] = r.lanes[l];
          const queue = s.mode === 'log' && s.kind === 'queue';
          const start = queue || s.mode === 'load' ? r.a[l] : Math.max(0, Math.min(r.a[l] - 2, lane.length - SLOTS));
          slots[l].forEach((slot, k) => {
            const i = start + k;
            const m = lane[i];
            slot.g.visible = !!m;
            if (!m) return;
            const done = i < r.a[l];
            slot.body.material = e.mat(m.dup ? 'red' : done ? 'base3' : COURT_PAINT[COURTS.indexOf(m.court)]);
            slot.g.scale.y = done ? 0.55 : 1;
            const text = s.mode === 'order' ? `${m.court}·v${m.v}` : `#${m.id}`;
            for (const d of slot.decals.values()) d.visible = false;
            let d = slot.decals.get(text);
            if (!d) slot.decals.set(text, (d = e.decal(text, 0.3, done ? 'ink' : 'white', { parent: slot.g, y: 0.47, flat: true })));
            d.visible = true;
          });
          const showPins = !outbox && !queue;
          const at = (off: number) => slotX(Math.max(-0.4, Math.min(SLOTS - 0.6, off - start)));
          pinsA[l].visible = showPins;
          pinsA[l].position.set(at(r.a[l]), 0.62, z + 0.66);
          pinsB[l].visible = showPins && parts.group2.visible && s.mode === 'log';
          pinsB[l].position.set(at(r.b[l]), 0.62, z - 0.66);
          const name = s.mode === 'order' && !s.keyed ? `P${l}` : `P${l} · sân ${COURTS[l]}`;
          e.label(`lane${l}`, name, V(-3.3, 0.75, z), { tone: 'muted', prio: 2 });
        });

        if (s.mode === 'order') {
          const copy = COURTS.map((c) => `sân ${c}: v${r.copy[c] ?? 0}`).join(' · ');
          e.label('copy', `Bản sao ${copy}`, V(4.2, 2.2, 0), { tone: r.bad ? 'red' : 'court', prio: 7 });
        } else if (s.mode === 'replay') e.label('copy', `Bảng doanh thu: ${r.total}.000đ`, V(3.3, 2.5, -3.7), { tone: 'court', prio: 7 });
        else if (s.mode === 'dedupe') e.label('copy', `Đếm ${r.counted} · thật ${r.total}`, V(4.2, 2.2, 0), { tone: r.counted > r.total ? 'red' : 'court', prio: 7 });
        else if (outbox) e.label('copy', `Điểm thưởng: ${r.points} cho ${r.orders} đơn`, V(4.2, 2.2, 0), { tone: r.points === r.orders ? 'court' : 'red', prio: 7 });
        else e.label('copy', null);

        if (r.key === prev.key && r.t > prev.t) {
          const on: (FlowHandle | undefined)[] = [];
          r.lanes.forEach((lane, l) => {
            if (lane.length > prev.len[l]) on.push(fin[l]);
            if (r.a[l] > prev.a[l]) on.push(fout[l]);
            if (r.b[l] > prev.b[l] || (s.mode === 'replay' && r.a[l] > prev.a[l])) on.push(freport[0]);
          });
          if (outbox) on.push(...frelay);
          pulse(on);
        } else if (r.key !== prev.key) pulse([]);
        prev = { t: r.t, key: r.key, made: r.made, len: r.lanes.map((x) => x.length), a: r.a, b: r.b };
        e.invalidate();
      },
    };
  },
  status: (s) => {
    const r = mqRun(s);
    const counters =
      s.mode === 'outbox'
        ? [{ label: 'Đơn đã lưu', value: String(r.orders) }, { label: 'Tin mất', value: String(r.lost) }, { label: 'Lần cộng điểm', value: String(r.points) }]
        : s.mode === 'order'
          ? [{ label: 'Lần bị lùi', value: String(r.back) }, { label: 'Tin cũ đã bỏ', value: String(r.skipped) }]
          : s.mode === 'replay'
            ? [{ label: 'Còn phải đọc', value: String(mqLag(r)) }, { label: 'Thư gửi lại', value: String(r.mails) }]
            : s.mode === 'dedupe'
              ? [{ label: 'Đếm được', value: String(r.counted) }, { label: 'Tin thật', value: String(r.total) }]
              : [{ label: 'Nhịp', value: String(r.t) }, { label: 'Lag', value: String(mqLag(r)) }];
    return { text: r.note, tone: r.bad ? 'red' : 'court', counters };
  },
  Actions: ({ s, set }) => (
    <>
      <Segmented<MqMode> label="Chuyện muốn xem" value={s.mode} onChange={(mode) => set((v) => ({ ...v, mode }))} options={MODES} />
      {s.mode === 'log' ? (
        <>
          <Segmented<'log' | 'queue'> label="Kiểu giao tin" value={s.kind} onChange={(kind) => set((v) => ({ ...v, kind }))} options={[{ value: 'log', label: 'Event log' }, { value: 'queue', label: 'Queue' }]} />
          <Toggle label="Thêm một bên nghe (group báo cáo)" value={s.groups === 2} onChange={(on) => set((v) => ({ ...v, groups: on ? 2 : 1 }))} />
        </>
      ) : null}
      {s.mode === 'order' ? (
        <>
          <Toggle label="Dùng sân làm key" value={s.keyed} onChange={(keyed) => set((v) => ({ ...v, keyed }))} />
          <Toggle label="Bên nhận chốt version" value={s.check} onChange={(check) => set((v) => ({ ...v, check }))} />
        </>
      ) : null}
      {s.mode === 'load' ? <Slider label="Số consumer" min={1} max={4} value={s.consumers} onChange={(n) => set((v) => ({ ...v, consumers: n as MqState['consumers'] }))} /> : null}
      {s.mode === 'replay' ? <Toggle label="Tách gửi thư ra group khác" value={s.split} onChange={(split) => set((v) => ({ ...v, split }))} /> : null}
      {s.mode === 'dedupe' ? <Toggle label="Lọc trùng theo ID tin" value={s.dedupe} onChange={(dedupe) => set((v) => ({ ...v, dedupe }))} /> : null}
      {s.mode === 'outbox' ? (
        <>
          <Toggle label="Ghi outbox cùng transaction" value={s.outbox} onChange={(outbox) => set((v) => ({ ...v, outbox }))} />
          <Toggle label="Bên nhận có bảng inbox" value={s.dedupe} onChange={(dedupe) => set((v) => ({ ...v, dedupe }))} />
        </>
      ) : null}
    </>
  ),
});
