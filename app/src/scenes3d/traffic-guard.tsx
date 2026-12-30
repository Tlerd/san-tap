import React from 'react';
import { Segmented, Slider, Toggle } from '../ui';
import { V, type FlowHandle, type Paint } from './engine';
import { BUCKET_CAP, tgDefaults, tgRun, tgSettled, tgStep, type Partner, type Policy, type TgMode, type TgState } from './logic/traffic-guard';
import { defineScene } from './types';

const MODES: { value: TgMode; label: string }[] = [
  { value: 'bucket', label: 'Token bucket' },
  { value: 'overload', label: 'Quá tải' },
  { value: 'room', label: 'Phòng chờ' },
  { value: 'breaker', label: 'Cổng chậm' },
  { value: 'retry', label: 'Gửi lại' },
];
const Z = [-1.8, -0.6, 0.6, 1.8];
const QUEUE_SHOWN = 8;

function init(props: Record<string, unknown>): TgState {
  const s: TgState = { ...tgDefaults };
  for (const k of Object.keys(tgDefaults) as (keyof TgState)[]) {
    if (k in props && typeof props[k] === typeof s[k]) (s as Record<string, unknown>)[k] = props[k];
  }
  return s;
}

export const scene = defineScene<TgState>({
  model: 'traffic-guard',
  init,
  sim: { step: tgStep, ms: 1000, settled: tgSettled },
  viewKey: (s) => s.mode,
  build(e) {
    e.sheet(15.5, 8.5, { y: -0.005 });
    const must = (name: string) => {
      const o = e.node(name);
      if (!o) throw new Error(`Thiếu node ${name} trong mô hình`);
      return o;
    };
    const parts = {
      client: must('part:client'), limiter: must('part:limiter'), queue: must('part:queue'), workers: must('part:workers'),
      server: must('part:server'), breaker: must('part:breaker'), partner: must('part:partner'),
    };
    const arm = must('node:gate_arm');
    const lever = must('node:lever');

    const tokens = Array.from({ length: BUCKET_CAP }, (_, i) => e.cyl(0.55, 0.2, 'mark', { x: -3.3, y: 0.2 + i * 0.33, z: -2.5 }));
    const line = Array.from({ length: QUEUE_SHOWN }, (_, i) => {
      const g = e.group({ x: -0.1 - i * 0.34, y: 0.06, z: (i % 2) * 0.3 - 0.15, part: 'queue' });
      e.cyl(0.13, 0.36, 'violet', { parent: g, seg: 14 });
      e.ball(0.12, 'violet', { parent: g, y: 0.48 });
      return g;
    });
    const jobs = Z.map((z) => e.box(0.62, 0.44, 0.6, 'violet', { x: 1.45, y: 0.22, z, r: 0.08 }));

    const flow = (channel: string, color: Paint) => e.flows(channel).map((pts) => e.flow(pts, { color, on: false, speed: 2.4, width: 0.06 }));
    const fin = flow('in', 'violet');
    const fwork = flow('work', 'mark');
    const fpartner = flow('partner', 'court');
    const all: FlowHandle[] = [...fin, ...fwork, ...fpartner];
    let timer: ReturnType<typeof setTimeout> | undefined;
    const pulse = (on: (FlowHandle | undefined)[]) => {
      clearTimeout(timer);
      for (const h of all) h.setOn(on.includes(h));
      if (e.motion) timer = setTimeout(() => all.forEach((h) => h.setOn(false)), 1600);
    };
    let prev = { t: 0, key: '' };

    return {
      parts,
      view: e.narrow ? { az: -68, el: 52 } : { az: 8, el: 44 },
      // Cảnh cổng chậm: nhìn cao hơn để rack không che cầu dao.
      homeView: (s) => (e.narrow ? { az: -68, el: s.mode === 'breaker' ? 66 : 52 } : { az: 8, el: 44 }),
      minFocus: 3,
      home: () => e.boxOf(...Object.values(parts).filter((o) => o.visible)),
      update(s, now) {
        const r = tgRun(s);
        const m = s.mode;
        parts.breaker.visible = m === 'breaker';
        parts.partner.visible = m === 'breaker' || m === 'retry';
        parts.server.visible = parts.workers.visible = m !== 'retry';
        parts.queue.visible = m !== 'bucket' && m !== 'breaker';
        parts.limiter.visible = m === 'bucket';
        tokens.forEach((t, i) => (t.visible = m === 'bucket' && i < r.tokens));

        const wire = (name: string, on: boolean) => {
          const o = e.node(`trace:${name}`);
          if (o) o.visible = on;
        };
        wire('partner:0', parts.partner.visible);
        Z.forEach((_, i) => wire(`work:${i}`, parts.workers.visible));

        const queued = m === 'retry' ? r.arrived : r.queue.length;
        line.forEach((g, i) => (g.visible = parts.queue.visible && i < queued));
        if (parts.queue.visible) e.label('count', m === 'retry' ? `${queued} lời gọi trong giây này` : `${queued} đang chờ`, V(-1.3, 1.3, 0.75), { tone: queued > 6 ? 'red' : 'muted', prio: 6 });
        else e.label('count', null);

        jobs.forEach((box, i) => {
          if (m === 'bucket') {
            box.visible = i < r.passed;
            box.material = e.mat('court');
            return;
          }
          const w = r.workers[i];
          box.visible = !!w && m !== 'retry';
          if (w) box.material = e.mat(w.fail ? 'red' : w.pay ? 'mark' : m === 'room' ? 'court' : 'violet');
        });

        const open = m === 'bucket' ? r.t > 0 && !r.bad : r.arrived > 0 && r.queue.length <= 8;
        e.animate(arm, 'gate', now ? 0 : 350, (k) => {
          const to = open ? -1.25 : 0;
          arm.rotation.x += (to - arm.rotation.x) * k;
        });
        const lift = r.breaker === 'open' ? 1.0 : r.breaker === 'half' ? 0.5 : 0;
        e.animate(lever, 'lever', now ? 0 : 400, (k) => (lever.rotation.z += (lift - lever.rotation.z) * k));
        if (m === 'breaker') {
          const name = { closed: 'đóng', open: 'mở', half: 'hé' }[r.breaker];
          e.flag('breaker', s.breaker ? `Cầu dao: ${name}` : 'Không có cầu dao', r.breaker === 'open' ? 'red' : null);
          e.flag('partner', { ok: 'Cổng: ổn', slow: 'Cổng: chậm', down: 'Cổng: sập' }[s.partner], s.partner === 'ok' ? null : 'red');
        } else if (m === 'retry') e.flag('partner', r.t > 5 ? 'Cổng: đã sống' : 'Cổng: sập', r.t > 5 ? 'court' : 'red');

        if (r.key === prev.key && r.t > prev.t) {
          const on: (FlowHandle | undefined)[] = [];
          if (r.arrived > 0) on.push(...fin);
          if (m !== 'retry') fwork.forEach((h, i) => r.workers[i] && on.push(h));
          if (m === 'bucket') on.push(...fwork.slice(0, r.passed));
          if ((m === 'breaker' && r.breaker !== 'open' && r.workers.some((w) => w?.pay)) || (m === 'retry' && r.arrived > 0)) on.push(...fpartner);
          pulse(on);
        } else if (r.key !== prev.key) pulse([]);
        prev = { t: r.t, key: r.key };
        e.invalidate();
      },
    };
  },
  status: (s) => {
    const r = tgRun(s);
    const busy = r.workers.filter(Boolean).length;
    const counters =
      s.mode === 'bucket'
        ? [{ label: 'Token', value: `${r.tokens}/${BUCKET_CAP}` }, { label: 'Cho qua', value: String(r.ok) }, { label: 'Bị 429', value: String(r.rejected) }]
        : s.mode === 'overload'
          ? [{ label: 'Xong kịp', value: String(r.ok) }, { label: 'Làm vô ích', value: String(r.wasted) }, { label: 'Bị 503', value: String(r.rejected) }, { label: 'Chờ lâu nhất', value: `${r.wait} s` }]
          : s.mode === 'room'
            ? [{ label: 'Đang chờ', value: String(r.queue.length) }, { label: 'Đã vào', value: String(r.ok) }, { label: 'Giây', value: String(r.t) }]
            : s.mode === 'breaker'
              ? [{ label: 'Worker bận', value: `${busy}/4` }, { label: 'Xem lịch bị kẹt', value: String(r.wasted) }, { label: 'Trả lời nhanh', value: String(r.rejected) }]
              : [{ label: 'Lời gọi tới cổng', value: String(r.calls.reduce((a, b) => a + b, 0)) }, { label: 'Thành công', value: `${r.ok}/6` }, { label: 'Giây', value: String(r.t) }];
    return { text: r.note, tone: r.bad ? 'red' : 'court', counters };
  },
  Actions: ({ s, set }) => (
    <>
      <Segmented<TgMode> label="Chuyện muốn xem" value={s.mode} onChange={(mode) => set((v) => ({ ...v, mode }))} options={MODES} />
      {s.mode === 'bucket' || s.mode === 'overload' || s.mode === 'room' ? (
        <Slider label={s.mode === 'room' ? 'Cho vào mỗi giây' : 'Request mỗi giây'} min={1} max={s.mode === 'room' ? 4 : 8} value={s.rate} onChange={(rate) => set((v) => ({ ...v, rate }))} />
      ) : null}
      {s.mode === 'overload' ? (
        <>
          <Toggle label="Chặn hàng chờ (đầy thì trả 503)" value={s.limit} onChange={(limit) => set((v) => ({ ...v, limit }))} />
          <Segmented<'open' | 'closed'> label="Cách phát tải thử" value={s.closed ? 'closed' : 'open'} onChange={(x) => set((v) => ({ ...v, closed: x === 'closed' }))} options={[{ value: 'open', label: 'Mô hình mở' }, { value: 'closed', label: 'Mô hình đóng' }]} />
        </>
      ) : null}
      {s.mode === 'breaker' ? (
        <>
          <Segmented<Partner> label="Cổng thanh toán" value={s.partner} onChange={(partner) => set((v) => ({ ...v, partner }))} options={[{ value: 'ok', label: 'Ổn' }, { value: 'slow', label: 'Chậm' }, { value: 'down', label: 'Sập' }]} />
          <Toggle label="Đặt timeout ngắn" value={s.timeout} onChange={(timeout) => set((v) => ({ ...v, timeout }))} />
          <Toggle label="Bật cầu dao (circuit breaker)" value={s.breaker} onChange={(breaker) => set((v) => ({ ...v, breaker }))} />
        </>
      ) : null}
      {s.mode === 'retry' ? (
        <Segmented<Policy> label="Khi lỗi thì" value={s.policy} onChange={(policy) => set((v) => ({ ...v, policy }))} options={[{ value: 'none', label: 'Không gửi lại' }, { value: 'now', label: 'Gửi lại ngay' }, { value: 'backoff', label: 'Backoff + jitter' }]} />
      ) : null}
    </>
  ),
});
