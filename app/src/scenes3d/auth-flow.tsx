import React from 'react';
import { Segmented, Toggle, Txt } from '../ui';
import { THREE, V, type FlowHandle, type Paint } from './engine';
import { allowed, init, messages, roleOnly, step, type Act, type Actor, type Factor, type Item, type Mode, type S, type Who } from './logic/auth-flow';
import { defineScene } from './types';

const PAIRS = ['user-app', 'app-auth', 'user-auth', 'app-api', 'user-thief', 'thief-auth', 'thief-app'];
const ITEMS: Item[] = ['password', 'otp', 'code', 'access', 'refresh', 'session', 'request', 'deny', 'data'];
const ITEM_NAME: Record<Item, string> = {
  password: 'mật khẩu', otp: 'mã hoặc chữ ký', code: 'code', access: 'access token', refresh: 'refresh token', session: 'cookie phiên', request: 'yêu cầu', deny: 'từ chối', data: 'dữ liệu',
};
const WHOS: Who[] = ['guest', 'staff', 'other'];
const ACTS: Act[] = ['view', 'confirm', 'refund'];
const GUARD: Partial<Record<Mode, string>> = {
  password: 'Kiểm chủ đơn ngay trong câu truy vấn',
  oauth: 'Bật chốt chặn (PKCE, kiểm aud)',
  refresh: 'Xoay vòng refresh token',
  role: 'Kiểm cả đơn và việc, mặc định từ chối',
};

export const scene = defineScene<S>({
  model: 'auth-flow',
  init,
  viewKey: (s) => s.mode,
  reveal: (s, id) =>
    id === 'matrix' && s.mode !== 'role' ? { ...s, mode: 'role', attack: 'none', pos: 0 }
    : id === 'thief' && (s.attack === 'none') ? { ...s, mode: 'mfa', attack: 'phish', pos: 0 }
    : s,
  build(e) {
    e.sheet(13, 10, { z: -0.2 });
    const must = (name: string) => {
      const o = e.node(name);
      if (!o) throw new Error(`Thiếu node ${name} trong mô hình`);
      return o;
    };
    const items = Object.fromEntries(ITEMS.map((i) => [i, must(`node:item-${i}`)])) as Record<Item, THREE.Object3D>;
    const cells = Array.from({ length: 9 }, (_, i) => must(`node:cell${i}`));
    const thief = must('part:thief');
    const matrix = must('part:matrix');
    const paths = new Map<string, THREE.Vector3[]>();
    const flows = new Map<string, FlowHandle>();
    const traces = new Map<string, THREE.Object3D>();
    for (const pair of PAIRS) {
      const line = e.flows(pair)[0];
      if (!line) throw new Error(`Thiếu đường ${pair}`);
      paths.set(pair, line);
      flows.set(pair, e.flow(line, { color: pair.includes('thief') ? 'red' : 'mark', on: false, width: 0.11 }));
      const t = e.node(`trace:${pair}:0`);
      if (t) traces.set(pair, t);
    }
    const link = (a: Actor, b: Actor) => {
      const pair = paths.has(`${a}-${b}`) ? `${a}-${b}` : `${b}-${a}`;
      const line = paths.get(pair)!;
      return { pair, pts: pair.startsWith(a) ? line : [...line].reverse() };
    };
    const along = (pts: THREE.Vector3[], k: number) => {
      const lens = pts.slice(1).map((p, i) => p.distanceTo(pts[i]));
      let d = k * lens.reduce((x, y) => x + y, 0);
      let i = 0;
      while (i < lens.length - 1 && d > lens[i]) d -= lens[i++];
      return pts[i].clone().lerp(pts[i + 1], Math.min(1, d / lens[i]));
    };
    let last = '';

    return {
      parts: { user: must('part:user'), app: must('part:app'), auth: must('part:auth'), api: must('part:api'), thief, matrix },
      view: e.narrow ? { az: 4, el: 54 } : { az: 10, el: 42 },
      minFocus: 3,
      homeView: (s) => (s.mode === 'role' ? { az: 0, el: e.narrow ? 40 : 34 } : { az: e.narrow ? 4 : 10, el: e.narrow ? 54 : 42 }),
      labelAt: { user: V(-4.4, 2, 1.2), app: V(-0.4, 1.8, 0.6), auth: V(-1.6, 2.9, -2.9), api: V(3.6, 2.6, -0.6), thief: V(2.6, 2.1, 3.2), matrix: V(2.3, 3.5, -3.6) },
      home: (s) => new THREE.Box3(V(-5.6, 0, -4), V(4.9, s.mode === 'role' ? 3.2 : 2.3, 4.2)),
      update(s, first) {
        const all = messages(s);
        const msg = s.pos > 0 ? all[Math.min(s.pos, all.length) - 1] : null;
        const bad = s.attack === 'leaked' || s.attack === 'phish' || s.attack === 'code' || s.attack === 'aud' || s.attack === 'stolen';
        thief.visible = bad;
        for (const [pair, t] of traces) t.visible = bad || !pair.includes('thief');
        matrix.visible = s.mode === 'role';
        cells.forEach((c, i) => {
          const who = WHOS[Math.floor(i / 3)];
          const act = ACTS[i % 3];
          const on = s.guard ? allowed(who, act) : roleOnly(who, act);
          const paint: Paint = !on ? 'base3' : allowed(who, act) ? 'court' : 'red';
          const m = e.mat(paint);
          c.traverse((x) => {
            if ((x as THREE.Mesh).isMesh) (x as THREE.Mesh).material = m;
          });
          c.position.z = s.mode === 'role' && who === s.who && act === s.act ? 0.25 : 0;
        });

        const route = msg ? link(msg.from, msg.to) : null;
        for (const [pair, h] of flows) h.setOn(route?.pair === pair);
        // Đường gấp khúc theo chiều gửi đi; đường dải sáng dùng chung hai chiều.
        const key = `${s.mode}${s.attack}${s.guard}${s.factor}${s.who}${s.act}:${s.pos}`;
        if (key !== last) {
          last = key;
          for (const o of Object.values(items)) {
            e.kill(o);
            o.visible = false;
          }
          if (msg && route) {
            const o = items[msg.item];
            o.visible = true;
            o.scale.setScalar(1.35);
            const put = (k: number) => o.position.copy(along(route.pts, k)).add(V(0, 0.25 + Math.sin(Math.PI * k) * 1.1 + k * 0.4, 0));
            put(0);
            e.animate(o, 'move', first ? 0 : 900, put);
            const end = route.pts[route.pts.length - 1].clone().add(V(0, 1.2, 0));
            e.label('msg', ITEM_NAME[msg.item], end, { prio: 9, tone: msg.tone === 'mark' ? 'mark' : msg.tone });
          } else e.label('msg', null);
        }
        e.invalidate();
      },
    };
  },
  sim: { step, ms: 1700, settled: (s) => s.pos >= messages(s).length },
  status: (s) => {
    const all = messages(s);
    const counters = [{ label: 'Lượt gửi', value: `${Math.min(s.pos, all.length)}/${all.length}` }];
    if (s.pos === 0) {
      const intro: Record<Mode, string> = {
        password: 'Đăng nhập bằng mật khẩu rồi xem đơn. Bấm Chạy.',
        mfa: s.attack === 'none' ? 'Đăng nhập với yếu tố thứ hai. Bấm Chạy.' : s.attack === 'leaked' ? 'Mật khẩu đã lộ. Kẻ gian thử đăng nhập. Bấm Chạy.' : 'Kẻ gian dựng trang đăng nhập giả. Bấm Chạy.',
        oauth: s.attack === 'aud' ? 'Kẻ gian có một token thật cấp cho app khác. Bấm Chạy.' : 'Đăng nhập bằng Google theo luồng code. Bấm Chạy.',
        refresh: 'Access token ngắn hạn, refresh token dài hạn. Bấm Chạy.',
        role: 'Đã đăng nhập chưa đủ: server còn phải hỏi người này được làm việc này trên đơn này không. Bấm Chạy.',
      };
      return { text: intro[s.mode], tone: 'mark' as const, counters };
    }
    const m = all[Math.min(s.pos, all.length) - 1];
    return { text: m.say, tone: m.tone, counters };
  },
  Actions: ({ s, set }) => {
    const change = (p: Partial<S>) => set((v) => ({ ...v, ...p, pos: 0 }));
    const attacks: Partial<Record<Mode, { value: string; label: string }[]>> = {
      password: [{ value: 'none', label: 'Bình thường' }, { value: 'idor', label: 'Đổi id đơn' }],
      mfa: [{ value: 'none', label: 'Bình thường' }, { value: 'leaked', label: 'Mật khẩu lộ' }, { value: 'phish', label: 'Trang giả' }],
      oauth: [{ value: 'none', label: 'Bình thường' }, { value: 'code', label: 'Chép code' }, { value: 'aud', label: 'Token app khác' }],
      refresh: [{ value: 'none', label: 'Bình thường' }, { value: 'stolen', label: 'Chép refresh' }],
    };
    return (
      <>
        <Txt v="small" tone="muted">Phần muốn xem</Txt>
        <Segmented<Mode> label="Phần muốn xem" value={s.mode} onChange={(mode) => change({ mode, attack: 'none', guard: false })} options={[
          { value: 'password', label: 'Mật khẩu' }, { value: 'mfa', label: 'Hai yếu tố' }, { value: 'oauth', label: 'OAuth' }, { value: 'refresh', label: 'Token' }, { value: 'role', label: 'Phân quyền' },
        ]} />
        {attacks[s.mode] ? <Segmented label="Tình huống" value={s.attack} onChange={(attack) => change({ attack })} options={attacks[s.mode]!} /> : null}
        {s.mode === 'mfa' ? (
          <Segmented<Factor> label="Yếu tố thứ hai" value={s.factor} onChange={(factor) => change({ factor })} options={[
            { value: 'none', label: 'Không có' }, { value: 'totp', label: 'Mã TOTP' }, { value: 'passkey', label: 'Passkey' },
          ]} />
        ) : null}
        {s.mode === 'role' ? (
          <>
            <Segmented<Who> label="Người gọi" value={s.who} onChange={(who) => change({ who })} options={[
              { value: 'guest', label: 'Khách' }, { value: 'staff', label: 'NV cụm A' }, { value: 'other', label: 'NV cụm khác' },
            ]} />
            <Segmented<Act> label="Việc muốn làm" value={s.act} onChange={(act) => change({ act })} options={[
              { value: 'view', label: 'Xem đơn' }, { value: 'confirm', label: 'Xác nhận' }, { value: 'refund', label: 'Hoàn tiền' },
            ]} />
          </>
        ) : null}
        {GUARD[s.mode] ? <Toggle label={GUARD[s.mode]!} value={s.guard} onChange={(guard) => change({ guard })} /> : null}
      </>
    );
  },
});
