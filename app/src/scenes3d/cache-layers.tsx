import React from 'react';
import { Btn, Row, Segmented, Slider, Toggle, Txt } from '../ui';
import { V, type Paint, type THREE } from './engine';
import { HOLD, KEY_STEPS, SLOTS, addKey, expire, init, keyStep, left, purge, queries, request, touchHold, visits, wait, write, type KeyMode, type Layer, type Mode, type Policy, type S } from './logic/cache-layers';
import { defineScene } from './types';

/** Đoạn đường gói tin đi để tới tầng trả lời. */
const HOPS: Record<Layer, number[]> = { browser: [], cdn: [0], redis: [0, 1, 2], db: [0, 1, 3] };
const num = (n: number) => n.toLocaleString('vi-VN');

export const scene = defineScene<S>({
  model: 'cache-layers',
  init,
  sim: { step: keyStep, ms: 1700, settled: (s) => s.pos >= KEY_STEPS, shown: (s) => s.mode === 'key' },
  build(e, first) {
    e.sheet(13.6, 6.4, { y: -0.13, z: -0.1 });
    // Màn hẹp: cảnh rộng ngang nên cho lấp sát khung.
    if (e.narrow) e.pad = 1;
    const must = (name: string) => {
      const o = e.node(name);
      if (!o) throw new Error(`Thiếu node ${name} trong mô hình`);
      return o;
    };
    const parts = { browser: must('part:browser'), cdn: must('part:cdn'), app: must('part:app'), redis: must('part:redis'), db: must('part:db') };

    const hops = e.flows('hop');
    const links = hops.map((pts) => e.flow(pts, { color: 'mark', width: 0.1, speed: 1.8, on: false }));
    const path = (ids: number[]) => ids.flatMap((i) => hops[i].map((p) => p.clone().setY(0.4)));

    const texts = (parent: THREE.Object3D, at: { x: number; y: number; z: number }, h: number, ink: string, flat = false) => {
      const made = new Map<string, THREE.Mesh>();
      return (text: string) => {
        if (text && !made.has(text)) made.set(text, e.decal(text, h, ink, { parent, ...at, flat }));
        for (const [k, m] of made) m.visible = k === text;
      };
    };
    const screen = texts(parts.browser, { x: 0, y: 0.72, z: -0.63 }, 0.5, '#262244');
    const slots = Array.from({ length: SLOTS }, (_, i) => {
      const g = e.group({ parent: parts.redis, x: i % 2 ? 0.56 : -0.56, y: 0.38, z: -0.68 + Math.floor(i / 2) * 0.68 });
      const block = e.box(1.0, 0.2, 0.56, 'violet', { parent: g, r: 0.06 });
      const name = texts(g, { x: 0, y: 0.206, z: 0 }, 0.26, '#FFFFFF', true);
      return { g, block, name };
    });

    let lastReq = first.req;
    return {
      parts,
      view: e.narrow ? { az: 0, el: 58 } : { az: 8, el: 42 },
      minFocus: 3.6,
      labelAt: {
        browser: V(-5.1, 1.75, 0.3),
        cdn: V(-2.55, 2.65, -0.9),
        app: V(0, 2.15, 0.8),
        redis: V(2.5, 0.8, -2.25),
        db: V(5.2, 2.2, 0.8),
      },
      update(s) {
        const path_ = s.mode === 'path';
        const copy = (c: S['cdn']) => (left(c, s.now) ? `${c!.price}k · ${left(c, s.now)}s` : 'trống');
        e.flag('browser', path_ ? `Trình duyệt: ${copy(s.browser)}` : 'Trình duyệt', path_ && s.answered?.by === 'browser' ? 'court' : null);
        e.flag('cdn', path_ ? `CDN: ${copy(s.cdn)}` : 'CDN', path_ && s.answered?.by === 'cdn' ? 'court' : s.mode === 'key' && s.pos === KEY_STEPS && s.keyMode === 'path' ? 'red' : null);
        e.flag('redis', path_ ? `Redis: ${copy(s.redis)}` : s.mode === 'redis' ? `Redis: ${s.slots.length}/${SLOTS}` : 'Redis', s.refused || (s.mode === 'redis' && !s.slots.some((x) => x.key === HOLD)) ? 'red' : null);
        e.flag('db', path_ ? `Database: ${s.price}k` : s.mode === 'stampede' && s.expired ? `${queries(s.singleFlight, s.instances)} query` : 'Database', s.mode === 'stampede' && s.expired ? (s.singleFlight ? 'court' : 'red') : null);
        screen(s.answered && s.mode !== 'redis' && s.mode !== 'stampede' ? `${s.answered.price}k` : '');
        slots.forEach((slot, i) => {
          const entry = s.mode === 'redis' ? s.slots[i] : undefined;
          slot.g.visible = !!entry;
          if (!entry) return;
          const paint: Paint = entry.key === HOLD ? 'court' : entry.ttl ? 'violet' : 'ink';
          slot.block.material = e.mat(paint);
          slot.name(entry.key);
        });
        for (const l of links) l.setOn(false);
        if (s.req !== lastReq) {
          lastReq = s.req;
          for (let i = 0; i < 8; i++) e.clearFly(`hop${i}`);
          if (s.mode === 'stampede') {
            const n = s.singleFlight ? Math.min(6, s.instances) : 8;
            for (let i = 0; i < n; i++) e.fly(path([3]), { key: `hop${i}`, size: 0.24, ball: true, paint: s.singleFlight ? 'mint' : 'red', ms: 1100, delay: i * 90, lift: 0.04 });
            links[3]?.setOn(true);
          } else if (s.answered) {
            const ids = s.mode === 'key' ? (s.answered.by === 'cdn' ? [0] : [0, 1, 3]) : HOPS[s.answered.by];
            ids.forEach((i) => links[i]?.setOn(true));
            if (ids.length) e.fly(path(ids), { key: 'hop0', size: 0.3, ball: true, ms: 500 + ids.length * 350, lift: 0.04 });
          }
        }
        e.invalidate();
      },
    };
  },
  status: (s) => {
    if (s.mode === 'path')
      return {
        text: s.note,
        tone: s.answered && s.answered.price !== s.price ? 'red' : s.answered && s.answered.by !== 'db' ? 'court' : 'mark',
        counters: [
          { label: 'Đồng hồ', value: `${s.now}s` },
          { label: 'Database đã đọc', value: `${s.dbReads} lần` },
        ],
      };
    if (s.mode === 'key') {
      const v = visits(s.keyMode);
      return {
        text: s.note,
        tone: s.pos < KEY_STEPS ? 'mark' : s.keyMode === 'path' ? 'red' : s.keyMode === 'tier' ? 'court' : 'mark',
        counters: [{ label: 'Số khóa (ví dụ)', value: num(v.keys) }, { label: 'Khách thường thấy', value: s.pos < KEY_STEPS ? '?' : `${v.guest}k` }],
      };
    }
    if (s.mode === 'stampede')
      return {
        text: s.note,
        tone: !s.expired ? 'mark' : s.singleFlight ? 'court' : 'red',
        counters: [{ label: 'Query vào database', value: s.expired ? num(queries(s.singleFlight, s.instances)) : '0' }],
      };
    return { text: s.note, tone: s.refused || !s.slots.some((x) => x.key === HOLD) ? 'red' : 'mark', counters: [{ label: 'Chỗ đã dùng', value: `${s.slots.length}/${SLOTS}` }] };
  },
  Actions: ({ s, set }) => {
    const restart = (mode: Mode, o: Partial<S> = {}) => set((v) => ({ ...init({ mode, policy: v.policy }), req: v.req, ...o }));
    return (
      <>
        <Segmented<Mode>
          label="Chuyện muốn xem"
          value={s.mode}
          onChange={(mode) => restart(mode)}
          options={[
            { value: 'path', label: 'Đường đi' },
            { value: 'key', label: 'Khóa CDN' },
            { value: 'stampede', label: 'Stampede' },
            { value: 'redis', label: 'Redis đầy' },
          ]}
        />
        {s.mode === 'path' ? (
          <>
            <Row>
              <Btn small kind="primary" label="Gửi request" onPress={() => set(request)} />
              <Btn small label="Chờ 40 giây" onPress={() => set((v) => wait(v))} />
              <Btn small label="Sửa giá" onPress={() => set(write)} />
              <Btn small label="Purge CDN" onPress={() => set(purge)} />
              <Btn small kind="quiet" label="Làm lại" onPress={() => restart('path')} />
            </Row>
            <Toggle label="Sửa giá xong app xóa key Redis" value={s.delOnWrite} onChange={(delOnWrite) => set((v) => ({ ...v, delOnWrite }))} />
          </>
        ) : null}
        {s.mode === 'key' ? (
          <Segmented<KeyMode>
            label="Khóa cache gồm"
            value={s.keyMode}
            onChange={(keyMode) => restart('key', { keyMode })}
            options={[
              { value: 'path', label: 'Đường dẫn' },
              { value: 'tier', label: '+ hạng giá' },
              { value: 'user', label: '+ user_id' },
            ]}
          />
        ) : null}
        {s.mode === 'stampede' ? (
          <>
            <Toggle label="Single-flight trong mỗi instance" value={s.singleFlight} onChange={(singleFlight) => restart('stampede', { singleFlight, instances: s.instances })} />
            <Slider label="Số instance của app" value={s.instances} min={1} max={6} onChange={(instances) => restart('stampede', { instances, singleFlight: s.singleFlight })} />
            <Row>
              <Btn small kind="primary" label="Cho key hết hạn" onPress={() => set(expire)} />
            </Row>
          </>
        ) : null}
        {s.mode === 'redis' ? (
          <>
            <Txt v="small" tone="muted">{`Trong Redis: ${s.slots.map((x) => (x.ttl ? x.key : `${x.key} (không TTL)`)).join(', ')}.`}</Txt>
            <Segmented<Policy>
              label="maxmemory-policy"
              value={s.policy}
              onChange={(policy) => set((v) => ({ ...init({ mode: 'redis', policy }), req: v.req }))}
              options={[
                { value: 'allkeys-lru', label: 'allkeys-lru' },
                { value: 'volatile-lru', label: 'volatile-lru' },
                { value: 'noeviction', label: 'noeviction' },
              ]}
            />
            <Row>
              <Btn small kind="primary" label="Ghi thêm key cache" onPress={() => set(addKey)} />
              <Btn small label="Đọc key giữ chỗ" onPress={() => set(touchHold)} />
              <Btn small kind="quiet" label="Làm lại" onPress={() => restart('redis')} />
            </Row>
          </>
        ) : null}
      </>
    );
  },
});
