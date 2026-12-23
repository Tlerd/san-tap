import React from 'react';
import { Btn, Row, Segmented, Toggle } from '../ui';
import { V, type THREE } from './engine';
import { PLACES, phases, sequenceMs, totalMs, trips, type Place } from './logic/net';
import { defineScene } from './types';

type S = { place: Place; keep: boolean; sent: number };
const OUT = ['phone', 'router', 'isp', 'edge', 'lb'];
const BACK = ['edge', 'isp', 'router', 'phone'];

export const scene = defineScene<S>({
  init: () => ({ place: 'sg', keep: true, sent: 0 }),
  build(e, start) {
    e.sheet(19, 8);
    const phone = e.group({ x: -7.6, z: 1.5, part: 'phone' });
    e.box(1.05, 0.14, 0.8, 'base2', { parent: phone, r: 0.05 });
    const body = e.group({ parent: phone, y: 0.12 });
    e.box(0.95, 1.8, 0.16, 'chip', { parent: body, r: 0.08 });
    e.box(0.8, 1.5, 0.03, 'sheet', { parent: body, y: 0.16, z: 0.08, r: 0.01 });
    e.box(0.56, 0.34, 0.03, 'courtSoft', { parent: body, y: 1.1, z: 0.1, r: 0.01 });
    e.box(0.56, 0.2, 0.05, 'ink', { parent: body, y: 0.34, z: 0.1, r: 0.02 });
    body.rotation.x = -0.14;

    const router = e.group({ x: -5.4, z: 0.4, part: 'router' });
    e.box(1.7, 1, 1.3, 'base', { parent: router, z: -0.6, r: 0.04 });
    const roof = e.cyl(1.32, 0.75, 'violet', { parent: router, y: 1, z: -0.6, top: 0.001, seg: 4 });
    roof.rotation.y = Math.PI / 4;
    e.box(0.9, 0.22, 0.5, 'chip', { parent: router, z: 0.5, r: 0.06 });
    for (const x of [-0.3, 0.3]) e.box(0.06, 0.6, 0.06, 'chip', { parent: router, x, z: 0.32, y: 0.15, r: 0.02 });

    const dns = e.group({ x: -3.4, z: -2.6, part: 'dns' });
    e.box(1.4, 1.1, 1, 'base2', { parent: dns, r: 0.08 });
    e.box(1.1, 0.5, 0.04, 'sheet', { parent: dns, y: 0.36, z: 0.5, r: 0.01 });
    e.decal('IP?', 0.36, 'ink', { parent: dns, y: 0.62, z: 0.53 });

    const isp = e.group({ x: -2.9, z: 0.6, part: 'isp' });
    e.box(0.9, 0.9, 0.9, 'base3', { parent: isp, r: 0.06 });
    e.cyl(0.05, 1.5, 'base3', { parent: isp, y: 0.9 });
    e.ball(0.12, 'red', { parent: isp, y: 2.4 });
    const sea = e.group({ x: -0.25, z: 0.4, part: 'isp' });
    e.box(3.5, 0.1, 5.6, 'inkSoft', { parent: sea, r: 0.05 }).castShadow = false;
    for (const [x, z] of [[-0.9, -1.8], [0.7, -1.2], [-0.4, 1.9], [0.9, 2.2]]) e.box(0.7, 0.02, 0.07, 'white', { parent: sea, x, z, y: 0.1, shadow: false });
    for (let i = 0; i < 8; i++) e.ball(0.13, 'chip', { x: -2.3 + i * 0.58, y: 0.16, z: 0.6 });
    for (let i = 1; i < 8; i++) e.bar(V(-2.3 + (i - 1) * 0.58, 0.16, 0.6), V(-2.3 + i * 0.58, 0.16, 0.6), 0.13, 'base3', undefined, 0.13);
    const ship = e.group({ x: 0.5, y: 0.08, z: -1.9 });
    e.box(1.1, 0.24, 0.42, 'ink', { parent: ship, r: 0.08 });
    e.box(0.36, 0.26, 0.3, 'white', { parent: ship, x: -0.26, y: 0.22, r: 0.03 });
    for (const x of [0.12, 0.36]) e.box(0.2, 0.18, 0.28, x < 0.2 ? 'mark' : 'court', { parent: ship, x, y: 0.22, r: 0.02 });
    ship.userData.ghost = true;

    e.box(7.4, 0.12, 5.2, 'base', { x: 5.4, z: 0.4, r: 0.06 }).castShadow = false;
    const edge = e.group({ x: 2.5, y: 0.12, z: 0.6, part: 'edge' });
    for (const z of [-0.85, 0.85]) e.box(0.36, 1.5, 0.36, 'ink', { parent: edge, z, r: 0.06 });
    e.box(0.36, 0.34, 2.1, 'ink', { parent: edge, y: 1.45, r: 0.06 });

    const lb = e.group({ x: 4.1, y: 0.12, z: 0.6, part: 'lb' });
    e.box(1.05, 0.7, 1.05, 'court', { parent: lb, r: 0.12 });
    for (const z of [-0.6, 0, 0.6]) e.arrow(V(0.45, 0.35, z * 0.4), V(1.05, 0.35, z * 1.5), 'court', 0.08, lb);

    // Server mở vỏ: card mạng dưới cùng, kernel ở giữa, app trên cùng.
    const spare = e.group({ x: 6.1, y: 0.12, z: -1.35 });
    e.box(1.5, 1.6, 0.9, 'base2', { parent: spare, r: 0.06 });
    for (const y of [0.35, 0.75, 1.15]) e.box(1.1, 0.12, 0.04, 'base3', { parent: spare, y, z: 0.45, r: 0.01 });
    const x = 6.1;
    e.box(1.9, 2.5, 0.1, 'base3', { x, y: 0.12, z: -0.25, r: 0.03 });
    const nic = e.group({ x, y: 0.14, z: 0.6, part: 'nic' });
    e.box(1.8, 0.42, 1.5, 'mint', { parent: nic, r: 0.05 });
    for (const dx of [-0.45, 0, 0.45]) e.box(0.3, 0.22, 0.04, 'chip', { parent: nic, x: dx, y: 0.1, z: 0.75, r: 0.01 });
    const kernel = e.group({ x, y: 0.7, z: 0.6, part: 'kernel' });
    e.box(1.8, 0.6, 1.5, 'violet', { parent: kernel, r: 0.05 });
    const app = e.group({ x, y: 1.44, z: 0.6, part: 'app' });
    e.box(1.8, 0.8, 1.5, 'ink', { parent: app, r: 0.08 });
    for (const dx of [-0.5, 0, 0.5]) e.ball(0.17, 'mark', { parent: app, x: dx, y: 0.4, z: 0.72 });

    const db = e.group({ x: 8.2, y: 0.12, z: -1.3, part: 'db' });
    e.db(0.68, 1.4, 'court', { parent: db });

    const parts: Record<string, THREE.Object3D> = { phone, router, dns, isp, edge, lb, nic, kernel, app, db };
    const anchors = {
      phone: V(-7.6, 1.2, 1.85),
      router: V(-5.4, 0.5, 0.95),
      dns: V(-3.4, 1.4, -2.3),
      isp: V(-2.9, 1.15, 0.7),
      edge: V(2.5, 0.75, 0.6),
      lb: V(4.1, 1.1, 0.6),
      nic: V(6.1, 0.4, 1.6),
      kernel: V(6.1, 1.05, 1.6),
      app: V(6.1, 1.9, 1.6),
      db: V(8.2, 1.85, -1),
    };
    let sent = start.sent;
    return {
      parts,
      anchors,
      view: e.narrow ? { az: -52, el: 40 } : { az: -14, el: 34 },
      minFocus: 3.6,
      quiet: e.narrow ? ['router', 'edge', 'lb', 'nic', 'kernel', 'app'] : [],
      labelAt: { isp: V(-1.2, 0.5, 0.6), nic: V(7.75, 0.1, 1.4), kernel: V(7.75, 0.75, 1.4), app: V(7.75, 1.5, 1.4), lb: V(4, 0.05, 1.7) },
      update(s) {
        e.label('place', `Server ở ${PLACES[s.place].name}, 1 vòng ${PLACES[s.place].rtt} ms`, V(5.6, 0.15, e.narrow ? 5 : 3.2), { prio: 7, tone: 'ink' });
        if (s.sent === sent) return;
        sent = s.sent;
        e.clearFly('req');
        const reuse = s.keep && s.sent > 1;
        const p = phases(s.place, reuse);
        // Mỗi vòng TCP và TLS đi tới load balancer rồi về, vòng HTTP đi tới database.
        const ids = ['phone'];
        for (let i = 1; i < trips(p); i++) ids.push(...OUT.slice(1), ...BACK);
        ids.push(...OUT.slice(1), 'nic', 'kernel', 'app', 'db', 'app', 'kernel', 'nic', 'lb', ...BACK);
        const pts = ids.map((i) => anchors[i as keyof typeof anchors]);
        e.setTrace(['phone', 'router', 'isp', 'edge', 'lb', 'nic', 'kernel', 'app', 'db'].map((i) => anchors[i as keyof typeof anchors]), 0.08);
        e.fly(pts, { key: 'req', size: 0.42, ms: 1500 + totalMs(p) * 9 });
      },
    };
  },
  status: (s) => {
    const first = totalMs(phases(s.place, false));
    const next = totalMs(phases(s.place, s.keep));
    const rtt = PLACES[s.place].rtt;
    return {
      text: !s.sent
        ? 'Bấm "Gửi request" và đếm số lần gói tin chạy qua cáp biển. Số ms là ví dụ, gọi từ Việt Nam.'
        : s.sent === 1
          ? `Request đầu phải đi 3 vòng: TCP, TLS, rồi mới tới HTTP. Mỗi vòng ${rtt} ms nên đường xa đắt gấp ba.`
          : s.keep
            ? 'Keep-alive giữ kết nối mở, nên request này chỉ đi 1 vòng.'
            : 'Tắt keep-alive thì request nào cũng trả đủ giá mở kết nối lại từ đầu.',
      tone: s.sent > 1 ? (s.keep ? 'court' : 'red') : 'mark',
      counters: [
        { label: 'Một vòng đi và về', value: `${rtt} ms` },
        { label: 'Request đầu', value: `${first} ms` },
        { label: 'Request kế tiếp', value: `${next} ms`, tone: s.keep ? 'court' : 'red' },
        { label: '5 request nối tiếp', value: `${sequenceMs(s.place, s.keep, 5).toLocaleString('vi-VN')} ms` },
      ],
    };
  },
  Actions: ({ s, set }) => (
    <>
      <Segmented<Place> label="Nơi đặt server" value={s.place} onChange={(place) => set((v) => ({ ...v, place, sent: 0 }))} options={[{ value: 'vn', label: 'Việt Nam' }, { value: 'sg', label: 'Singapore' }, { value: 'us', label: 'Mỹ' }]} />
      <Toggle label="Keep-alive: giữ kết nối cho request sau" value={s.keep} onChange={(keep) => set((v) => ({ ...v, keep, sent: 0 }))} />
      <Row>
        <Btn small kind="primary" label={s.sent ? 'Gửi request kế tiếp' : 'Gửi request'} onPress={() => set((v) => ({ ...v, sent: v.sent + 1 }))} />
        <Btn small kind="quiet" label="Đóng kết nối, làm lại" disabled={!s.sent} onPress={() => set((v) => ({ ...v, sent: 0 }))} />
      </Row>
    </>
  ),
});
