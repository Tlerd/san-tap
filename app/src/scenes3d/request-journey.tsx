import React from 'react';
import { Btn, Row, Segmented, Toggle } from '../ui';
import { V, type FlowHandle, type THREE } from './engine';
import { PLACES, phases, sequenceMs, totalMs, trips, type Place } from './logic/net';
import { journeyFlowProfile, type JourneyChannel } from './logic/request-flow';
import { defineScene } from './types';

type S = { place: Place; keep: boolean; sent: number };
const OUT = ['phone', 'router', 'isp', 'edge', 'lb'];
const BACK = ['edge', 'isp', 'router', 'phone'];

export const scene = defineScene<S>({
  model: 'request-journey',
  init: (props) => {
    const place: Place = props.place === 'vn' || props.place === 'sg' || props.place === 'us' ? props.place : 'sg';
    const keep = typeof props.keep === 'boolean' ? props.keep : true;
    return { place, keep, sent: 0 };
  },
  build(e, start) {
    e.sheet(19.6, 8.4);

    const must = (name: string) => {
      const o = e.node(name);
      if (!o) throw new Error(`Thiếu node ${name} trong mô hình`);
      return o;
    };

    const phone = must('part:phone');
    const router = must('part:router');
    const dns = must('part:dns');
    const isp = must('part:isp');
    const edge = must('part:edge');
    const lb = must('part:lb');
    const nic = must('part:nic');
    const kernel = must('part:kernel');
    const app = must('part:app');
    const db = must('part:db');
    const workers = [0, 1, 2].map((i) => must(`node:worker${i}`));

    // Chữ IP? trên màn hình máy chủ DNS.
    e.decal('IP?', 0.36, 'ink', { parent: dns, y: 0.67, z: 0.56 });

    // 4 kênh tín hiệu dọc đường request: Wi-Fi, DNS, cáp biển, mạng nội bộ datacenter.
    const channels: JourneyChannel[] = ['wifi', 'dns', 'subsea', 'dc'];
    const handles: Record<JourneyChannel, FlowHandle[]> = { wifi: [], dns: [], subsea: [], dc: [] };
    for (const ch of channels) {
      const width = ch === 'subsea' ? 0.056 : ch === 'dc' ? 0.048 : 0.044;
      handles[ch] = e.flows(ch).map((pts) => e.flow(pts, { color: 'mark', width, speed: 1.6, on: true }));
    }

    // Các goroutine trong app xoay nhẹ để thể hiện tiến trình đang hoạt động.
    e.onFrame = (_now, dt) => {
      if (!e.motion) return false;
      const spin = (dt / 1000) * 1.4;
      workers.forEach((w, i) => {
        w.rotation.z += i % 2 === 0 ? spin : -spin;
      });
      return true;
    };

    const parts: Record<string, THREE.Object3D> = { phone, router, dns, isp, edge, lb, nic, kernel, app, db };
    const anchors = {
      phone: V(-7.6, 1.32, 1.72),
      router: V(-5.4, 0.55, 0.95),
      dns: V(-3.4, 1.46, -2.35),
      isp: V(-2.9, 1.18, 0.68),
      edge: V(2.5, 0.88, 0.6),
      lb: V(4.1, 1.18, 0.6),
      nic: V(6.1, 0.44, 1.56),
      kernel: V(6.1, 1.1, 1.56),
      app: V(6.1, 1.98, 1.56),
      db: V(8.25, 1.9, -1.05),
    };
    let sent = start.sent;

    return {
      parts,
      anchors,
      view: e.narrow ? { az: -52, el: 40 } : { az: -14, el: 34 },
      minFocus: 3.6,
      quiet: e.narrow ? ['router', 'edge', 'lb', 'nic', 'kernel', 'app'] : [],
      labelAt: {
        isp: V(-1.2, 0.55, 0.6),
        nic: V(7.75, 0.18, 1.45),
        kernel: V(7.75, 0.82, 1.45),
        app: V(7.75, 1.6, 1.45),
        lb: V(4.1, 0.15, 1.75),
      },
      update(s) {
        e.label('place', `Server ở ${PLACES[s.place].name}, 1 vòng ${PLACES[s.place].rtt} ms`, V(5.6, 0.18, e.narrow ? 5 : 3.3), {
          prio: 7,
          tone: 'ink',
        });

        const prof = journeyFlowProfile(s.place, s.keep, s.sent);
        for (const ch of channels) {
          const p = prof[ch];
          handles[ch].forEach((h) => {
            h.setOn(p.on);
            if (p.on) {
              h.setSpeed(p.speed);
              h.setColor(p.color);
            }
          });
        }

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
      <Segmented<Place>
        label="Nơi đặt server"
        value={s.place}
        onChange={(place) => set((v) => ({ ...v, place, sent: 0 }))}
        options={[
          { value: 'vn', label: 'Việt Nam' },
          { value: 'sg', label: 'Singapore' },
          { value: 'us', label: 'Mỹ' },
        ]}
      />
      <Toggle label="Keep-alive: giữ kết nối cho request sau" value={s.keep} onChange={(keep) => set((v) => ({ ...v, keep, sent: 0 }))} />
      <Row>
        <Btn small kind="primary" label={s.sent ? 'Gửi request kế tiếp' : 'Gửi request'} onPress={() => set((v) => ({ ...v, sent: v.sent + 1 }))} />
        <Btn small kind="quiet" label="Đóng kết nối, làm lại" disabled={!s.sent} onPress={() => set((v) => ({ ...v, sent: 0 }))} />
      </Row>
    </>
  ),
});
