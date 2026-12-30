import React from 'react';
import { Segmented, Slider, Toggle, Txt } from '../ui';
import { V, type FlowHandle, type Paint, type THREE } from './engine';
import { DEFAULTS, frameOf, frames, settled, step, times, testResult, type Channel, type Line, type Mode, type Page } from './logic/render-pipeline';
import { defineScene } from './types';

const MODES: { value: Mode; label: string }[] = [
  { value: 'build', label: 'Build' },
  { value: 'load', label: 'Tải trang' },
  { value: 'offline', label: 'Offline' },
  { value: 'react', label: 'React' },
  { value: 'data', label: 'Dữ liệu cũ' },
  { value: 'a11y', label: 'Trợ năng' },
  { value: 'test', label: 'Test' },
];
const ROW: Record<Line['k'], { plate: Paint; ink: string }> = {
  text: { plate: 'inkSoft', ink: '#262244' },
  ok: { plate: 'court', ink: '#FFFFFF' },
  bad: { plate: 'red', ink: '#FFFFFF' },
  off: { plate: 'markSoft', ink: '#5A4300' },
  ghost: { plate: 'white', ink: '#8496B2' },
};
const CHANNEL: Record<Channel, Paint> = { build: 'mark', deploy: 'mint', data: 'mint', net: 'mark', local: 'violet', a11y: 'violet', test: 'mark' };

const start = (props: Record<string, unknown>): Page => {
  const s: Page = { ...DEFAULTS, pos: 0 };
  if (MODES.some((m) => m.value === props.mode)) s.mode = props.mode as Mode;
  for (const k of ['ssr', 'split', 'changed', 'networkFirst', 'offline', 'keyById', 'generation', 'button', 'waitState'] as const)
    if (typeof props[k] === 'boolean') s[k] = props[k] as boolean;
  for (const k of ['jsKb', 'dataMs', 'replyMs'] as const) if (typeof props[k] === 'number') s[k] = props[k] as number;
  return s;
};

export const scene = defineScene<Page>({
  model: 'render-pipeline',
  init: start,
  sim: { step, ms: 1500, settled },
  build(e) {
    e.sheet(13, 8.6, { y: -0.13, x: -0.3, z: 0.1 });
    // Màn hẹp: cảnh rộng ngang nên cho lấp sát khung.
    if (e.narrow) e.pad = 1;
    const must = (name: string) => {
      const o = e.node(name);
      if (!o) throw new Error(`Thiếu node ${name} trong mô hình`);
      return o;
    };
    const parts = {
      src: must('part:src'),
      bundler: must('part:bundler'),
      server: must('part:server'),
      api: must('part:api'),
      cache: must('part:cache'),
      browser: must('part:browser'),
      reader: must('part:reader'),
      tester: must('part:tester'),
    };
    const gears = [must('node:gear0'), must('node:gear1')];
    const chunks = [0, 1, 2].map((i) => must(`node:chunk${i}`));
    const finger = must('node:finger');

    const rows = [0, 1, 2, 3, 4].map((i) => {
      const g = e.group({ parent: parts.browser, y: 2.34 - i * 0.39, z: 0.14 });
      const plate = e.box(3.2, 0.34, 0.02, 'inkSoft', { parent: g, y: -0.17, shadow: false });
      const texts = new Map<string, THREE.Mesh>();
      return (line?: Line) => {
        g.visible = !!line;
        if (!line) return;
        plate.material = e.mat(ROW[line.k].plate);
        const key = `${line.k}|${line.t}`;
        if (!texts.has(key)) texts.set(key, e.decal(line.t, 0.27, ROW[line.k].ink, { parent: g, z: 0.022 }));
        for (const [k, m] of texts) m.visible = k === key;
      };
    });

    const links = {} as Record<Channel, FlowHandle[]>;
    for (const ch of Object.keys(CHANNEL) as Channel[]) links[ch] = e.flows(ch).map((pts) => e.flow(pts, { color: CHANNEL[ch], width: 0.09, speed: 1.8, on: false }));

    return {
      parts,
      view: e.narrow ? { az: 0, el: 55 } : { az: 8, el: 43 },
      quiet: e.narrow ? ['src', 'reader', 'tester'] : [],
      minFocus: 3.6,
      labelAt: {
        browser: V(3.6, 3.35, 1.6),
        api: V(3.0, 1.85, -2.9),
        server: V(0.5, 2.55, -2.3),
        cache: V(-0.2, 1.25, 0.9),
        tester: V(0.6, 0.5, 3.75),
        reader: V(-2.9, 1.45, 1.9),
      },
      update(s, now) {
        const fr = frameOf(s);
        const dur = now ? 0 : 500;
        rows.forEach((row, i) => row(fr.screen[i]));
        chunks.forEach((c, i) => e.to(c, { s: i < fr.chunks ? 1 : 0.001 }, dur));
        gears.forEach((g, i) => e.to(g, { ry: (i ? -1 : 1) * (s.mode === 'build' ? s.pos * 0.9 : 0) }, dur));
        e.to(finger, { y: fr.finger ? -0.3 : 0 }, dur);
        for (const ch of Object.keys(links) as Channel[]) links[ch].forEach((h) => h.setOn(fr.links.includes(ch)));
        e.flag('reader', fr.reader ? `Đọc: “${fr.reader}”` : 'Trình đọc màn hình', fr.reader ? 'court' : null);
        e.flag('cache', s.mode === 'data' ? 'Cache dữ liệu' : s.mode === 'offline' ? 'Service worker' : 'Cache trình duyệt');
        e.invalidate();
      },
    };
  },
  status: (s) => {
    const fr = frameOf(s);
    const counters = [{ label: 'Nhịp', value: `${Math.min(s.pos, frames(s).length - 1) + 1}/${frames(s).length}` }];
    if (s.mode === 'load') {
      const x = times(s);
      counters.push({ label: 'Thấy nội dung (ví dụ)', value: `${x.seen.toLocaleString('vi-VN')}ms` }, { label: 'Bấm được', value: `${x.usable.toLocaleString('vi-VN')}ms` });
    }
    if (s.mode === 'test') {
      const r = testResult(s);
      counters.push({ label: 'Test chạy', value: `${r.took}ms` }, { label: 'Kết quả', value: r.pass ? 'Xanh' : 'Đỏ' });
    }
    return { text: fr.note, tone: fr.tone, counters };
  },
  Actions: ({ s, set }) => {
    const change = (o: Partial<Page>) => set((v) => ({ ...v, ...o, pos: 0 }));
    return (
      <>
        {/* Chữ trên màn hình trong cảnh khá nhỏ ở điện thoại, nên lặp lại ở đây. */}
        <Txt v="small" tone="muted">{`Trên màn hình: ${frameOf(s).screen.map((l) => l.t).join(' | ')}`}</Txt>
        <Segmented<Mode> label="Chuyện muốn xem" value={s.mode} onChange={(mode) => change({ mode })} options={MODES} />
        {s.mode === 'load' ? (
          <>
            <Segmented label="Nơi dựng HTML" value={s.ssr ? 'ssr' : 'csr'} onChange={(v) => change({ ssr: v === 'ssr' })} options={[{ value: 'csr', label: 'Trình duyệt (CSR)' }, { value: 'ssr', label: 'Server (SSR)' }]} />
            <Slider label="Gói JavaScript" value={s.jsKb} min={50} max={600} step={50} format={(v) => `${v}kB`} onChange={(jsKb) => change({ jsKb })} />
            <Slider label="Server lấy dữ liệu" value={s.dataMs} min={100} max={1500} step={100} format={(v) => `${v}ms`} onChange={(dataMs) => change({ dataMs })} />
          </>
        ) : null}
        {s.mode === 'build' ? (
          <>
            <Toggle label="Tách trang quản trị ra chunk riêng" value={s.split} onChange={(split) => change({ split })} />
            <Toggle label="Sau đó sửa một dòng ở trang quản trị" value={s.changed} onChange={(changed) => change({ changed })} />
          </>
        ) : null}
        {s.mode === 'offline' ? (
          <>
            <Segmented label="Chiến lược cho HTML" value={s.networkFirst ? 'net' : 'cache'} onChange={(v) => change({ networkFirst: v === 'net' })} options={[{ value: 'cache', label: 'Cache-first' }, { value: 'net', label: 'Network-first' }]} />
            <Toggle label="Đang mất mạng" value={s.offline} onChange={(offline) => change({ offline })} />
          </>
        ) : null}
        {s.mode === 'react' ? <Toggle label="Key là request.id (tắt: key là vị trí)" value={s.keyById} onChange={(keyById) => change({ keyById })} /> : null}
        {s.mode === 'data' ? <Toggle label="Mỗi khóa giữ số thế hệ" value={s.generation} onChange={(generation) => change({ generation })} /> : null}
        {s.mode === 'a11y' ? <Toggle label="Ô giờ là thẻ button (tắt: div)" value={s.button} onChange={(button) => change({ button })} /> : null}
        {s.mode === 'test' ? (
          <>
            <Toggle label="Chờ tới khi chữ hiện (tắt: ngủ 500ms)" value={s.waitState} onChange={(waitState) => change({ waitState })} />
            <Slider label="Server trả lời sau" value={s.replyMs} min={100} max={1500} step={20} format={(v) => `${v}ms`} onChange={(replyMs) => change({ replyMs })} />
          </>
        ) : null}
      </>
    );
  },
});
