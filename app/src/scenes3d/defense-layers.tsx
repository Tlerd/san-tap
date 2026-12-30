import React from 'react';
import { Btn, Row, Toggle, Txt } from '../ui';
import { THREE, V, type FlowHandle } from './engine';
import { EVENTS, LAYERS, send, type Attack, type Guard } from './logic/defense';
import { ROAD, segmentsTravelled, timeAt } from './logic/defense-route';
import { textOf } from './content';
import { defineScene } from './types';

type S = { off: Guard[]; event: Attack | null; tick: number };

const ASK: Record<Attack, string> = {
  flood: 'Bot gửi dồn dập',
  sniff: 'Nghe lén Wi-Fi',
  stolen: 'Lộ mật khẩu',
  others: 'Xem lượt đặt người khác',
  hostile: 'Đầu vào phá phách',
  drop: 'App đòi xoá bảng',
  lost: 'Mất database',
};
const STOPPED: Record<Attack, Partial<Record<Guard, string>>> = {
  flood: { edge: 'CDN và WAF chặn bớt ngay ngoài cửa, server vẫn rảnh cho người thật.' },
  sniff: { tls: 'Người nghe lén chỉ thấy dữ liệu đã mã hoá.' },
  stolen: { authn: 'Thiếu mã thứ hai, nên mật khẩu bị lộ chưa đủ để đăng nhập.' },
  others: { authz: 'Lượt đặt này không phải của người gọi, nên bị từ chối.' },
  hostile: { input: 'Dữ liệu sai dạng bị từ chối trước khi tới code xử lý.', params: 'Lọt qua kiểm tra, nhưng database nhận nó là dữ liệu chứ không phải lệnh.' },
  drop: { rights: 'Tài khoản của app không có quyền xoá bảng, nên database từ chối.' },
  lost: { backup: 'Khôi phục từ bản sao lưu. Phần ghi sau bản sao cuối vẫn có thể mất.' },
};
const THROUGH: Record<Attack, string> = {
  flood: 'Lọt qua: server phải gánh hết, người thật bị chờ.',
  sniff: 'Lọt qua: người cùng mạng đọc được cả cookie đăng nhập.',
  stolen: 'Lọt qua: kẻ gian vào như chính chủ. Các lớp sau tưởng đó là người thật.',
  others: 'Lọt qua: đổi một con số trên địa chỉ là thấy lượt đặt của người khác.',
  hostile: 'Lọt qua: câu SQL bị đổi nghĩa. Quyền database chỉ giới hạn được thiệt hại.',
  drop: 'Lọt qua: bảng đặt sân bị xoá.',
  lost: 'Không có bản sao lưu: dữ liệu mất hẳn.',
};

const nameOf = (g: string) => textOf('defense-layers')!.parts.find((p) => p.id === g)!.label;
const on = (s: S) => new Set<Guard>(LAYERS.filter((l) => !s.off.includes(l)));
const flip = (s: S, g: Guard): S => ({ off: s.off.includes(g) ? s.off.filter((x) => x !== g) : [...s.off, g], event: null, tick: s.tick });

/** Chiều cao nhãn trên mỗi trạm, khớp hình trong blender/scenes/defense-layers.py. */
const TOP: Record<Guard | 'data', number> = { edge: 2.2, tls: 1.4, authn: 1.55, authz: 1.65, input: 1.65, params: 1.2, rights: 1.75, backup: 1.65, data: 1.6 };
const GUARDS: Guard[] = ['edge', 'authn', 'authz', 'input'];
const PACKET_Y = 0.42;

export const scene = defineScene<S>({
  model: 'defense-layers',
  init: () => ({ off: [], event: null, tick: 0 }),
  build(e) {
    const must = (name: string) => {
      const o = e.node(name);
      if (!o) throw new Error(`Thiếu ${name} trong mô hình`);
      return o;
    };
    // Màn hẹp: xoay cả khu 90 độ, đường vào chạy từ trên xuống bên trái rồi vòng lên bên phải.
    if (e.narrow) e.gltf!.rotation.y = -Math.PI / 2;

    const parts: Record<string, THREE.Object3D> = {};
    const labelAt: Record<string, THREE.Vector3> = {};
    for (const id of [...LAYERS, 'data'] as const) {
      parts[id] = must(`part:${id}`);
      parts[id].updateWorldMatrix(true, false);
      labelAt[id] = parts[id].getWorldPosition(V()).add(V(0, TOP[id], 0));
    }
    // Màn hẹp: nhãn cửa ngoài hạ xuống phía trong, để không che kẻ tấn công đang đi vào.
    if (e.narrow) labelAt.edge.add(V(0, -1.6, 1));

    // Các đoạn đường vào (đã tính cả phép xoay).
    const road = e.flows('road').map((pts) => pts.map((p) => V(p.x, PACKET_Y, p.z)));
    const lanes: FlowHandle[] = e.flows('road').map((pts) => e.flow(pts, { color: 'court', width: 0.05, speed: 1.2 }));
    const restore = e.flows('restore')[0];
    const restoreLane = e.flow(restore, { color: 'court', width: 0.07, speed: 1.4, on: false });

    const gates = Object.fromEntries(ROAD.map((id) => [id, must(`node:gate-${id}`)])) as Record<(typeof ROAD)[number], THREE.Object3D>;
    const leaves = [must('node:leaf-authz-l'), must('node:leaf-authz-r')];
    /** 0 là đóng (đang canh), 1 là mở. */
    const pose: Partial<Record<Guard, (k: number) => void>> = {
      edge: (k) => (gates.edge.rotation.x = -1.3 * k),
      authn: (k) => (gates.authn.position.y = 0.5 - 0.42 * k),
      authz: (k) => leaves.forEach((o, i) => (o.position.z = (i ? 1 : -1) * (0.31 + 0.58 * k))),
      rights: (k) => (gates.rights.rotation.y = 1.7 * k),
    };
    const opened: Partial<Record<Guard, number>> = {};
    const setGate = (id: Guard, to: number, dur: number) => {
      const from = opened[id] ?? 0;
      e.animate(gates[id as (typeof ROAD)[number]], 'gate', dur, (k) => {
        opened[id] = from + (to - from) * k;
        pose[id]?.(opened[id]!);
      });
    };

    const beacons = {} as Record<Guard, THREE.Mesh[]>;
    const stop = {} as Record<Guard, THREE.Mesh>;
    for (const id of LAYERS) {
      if (id === 'backup') continue;
      beacons[id] = [];
      must(`node:beacon-${id}`).traverse((o) => (o as THREE.Mesh).isMesh && beacons[id].push(o as THREE.Mesh));
      // Ô sáng trên mặt đường, ngay chỗ sự cố bị chặn.
      stop[id] = e.cyl(0.62, 0.02, 'court', { parent: parts[id], x: -0.75, y: 0.05, alpha: 0.5, seg: 40 });
    }
    stop.backup = e.cyl(1.2, 0.02, 'court', { parent: parts.backup, y: 0.13, alpha: 0.35, seg: 40 });

    const tapes = must('node:tapes');
    const dbOk = must('node:db-ok');
    const dbBroken = must('node:db-broken');
    const bots = must('node:bots');
    const spy = must('node:spy');
    const intruder = must('node:intruder');

    // Đo khung khi mọi thứ còn hiện, để kẻ tấn công đứng ngoài cửa không bị cắt khỏi hình.
    const whole = e.boxOf(e.root);

    let sent = 0;
    const clear = () => {
      for (let i = 0; i < 5; i++) e.clearFly(`act${i}`);
      for (const id of ROAD) {
        e.kill(gates[id], 'pass');
        e.kill(gates[id], 'gate');
      }
    };

    /** Gói tin đi vào, cổng còn canh thì mở cho đi qua rồi đóng lại. */
    const launch = (s: S, out: ReturnType<typeof send>) => {
      if (s.event === 'lost') {
        if (out.kind === 'restored') {
          const path = restore.map((p) => V(p.x, PACKET_Y, p.z));
          e.fly(path, { key: 'act0', paint: 'court', size: 0.4, ms: 1700, lift: 0, keep: true });
        }
        return;
      }
      const count = segmentsTravelled(out);
      const path = road.slice(0, count).flatMap((seg, i) => (i ? seg.slice(1) : seg));
      const lens = path.slice(1).map((p, i) => p.distanceTo(path[i]));
      const total = lens.reduce((a, b) => a + b, 0);
      const ms = 700 + total * 130;
      const packets = s.event === 'flood' ? 5 : 1;
      for (let n = 0; n < packets; n++) {
        const way = path.map((p) => p.clone());
        // Gói đến sau xếp hàng phía sau gói trước, trên đoạn cuối.
        const last = way.length - 1;
        const back = way[last - 1].clone().sub(way[last]).normalize();
        way[last].addScaledVector(back, n * 0.4);
        e.fly(way, { key: `act${n}`, paint: 'red', size: s.event === 'flood' ? 0.3 : 0.42, ms, lift: 0, keep: true, ball: true, delay: n * 190 });
      }
      let gone = 0;
      let at = 0;
      ROAD.slice(0, count - 1).forEach((id, k) => {
        gone += road[k].slice(1).reduce((a, p, i) => a + p.distanceTo(road[k][i]), 0);
        // Trạm nằm cách điểm cuối đoạn 0,75 về phía trước.
        at = timeAt(Math.min(1, (gone + 0.75) / total)) * ms;
        if (s.off.includes(id) || !pose[id]) return;
        e.animate(gates[id], 'pass', 700, (x) => pose[id]!(Math.sin(Math.PI * x)), undefined, Math.max(0, at - 350));
      });
    };

    return {
      parts,
      labelAt,
      view: e.narrow ? { az: 0, el: 54 } : { az: -20, el: 44 },
      minFocus: 6,
      home: () => whole,
      update(s, first) {
        const out = s.event ? send(s.event, on(s)) : null;
        const harmed = !!s.event && out?.kind === 'through' && (s.event === 'drop' || s.event === 'lost' || s.event === 'hostile');
        dbOk.visible = !harmed;
        dbBroken.visible = harmed;
        bots.visible = s.event === 'flood';
        spy.visible = s.event === 'sniff';
        intruder.visible = !!s.event && ['stolen', 'others', 'hostile', 'drop'].includes(s.event);

        const fresh = first || s.tick !== sent || !s.event;
        if (fresh) clear();
        for (const id of LAYERS) {
          const off = s.off.includes(id);
          const caught = !!out && out.kind !== 'through' && out.at === id;
          stop[id].visible = caught;
          for (const m of beacons[id] ?? []) m.material = e.mat(caught ? 'court' : off ? 'base3' : s.event ? 'base' : 'mint');
          if (id !== 'backup') {
            // Lớp đã tắt: cổng mở toang, người gác bỏ đi. Không chỉ dựa vào màu.
            setGate(id, off ? 1 : 0, first ? 0 : 450);
            if (id === 'tls' || id === 'input' || id === 'params') gates[id].visible = !off;
          }
          if (GUARDS.includes(id)) must(`node:guard-${id}`).visible = !off;
          const word = caught ? (out.kind === 'restored' ? 'khôi phục' : 'chặn') : off ? 'tắt' : '';
          e.flag(id, word ? `${nameOf(id)}: ${word}` : nameOf(id), caught ? 'court' : off ? 'muted' : null);
        }
        tapes.visible = !s.off.includes('backup');
        e.flag('data', nameOf('data'), s.event && out?.kind === 'through' ? 'red' : null);

        // Chưa có sự cố: người dùng thật đi vào đều đặn. Có sự cố: chỉ sáng đoạn nó đã đi.
        const travelled = !out ? road.length : s.event === 'lost' ? 0 : segmentsTravelled(out);
        lanes.forEach((lane, i) => {
          lane.setOn(i < travelled);
          lane.setColor(out ? 'red' : 'court');
        });
        restoreLane.setOn(s.event === 'lost' && out?.kind === 'restored');

        if (s.event && !first && s.tick !== sent) launch(s, out!);
        sent = s.tick;
        e.invalidate();
      },
    };
  },
  pick: (s, id) => ((LAYERS as readonly string[]).includes(id) ? flip(s, id as Guard) : null),
  status: (s) => {
    const live = LAYERS.length - s.off.length;
    const counters = [{ label: 'Lớp đang bật', value: `${live}/${LAYERS.length}`, tone: s.off.length ? ('red' as const) : ('court' as const) }];
    if (!s.event) return { text: 'Tắt vài lớp nếu muốn, rồi gửi một sự cố. Đoán trước nó dừng ở đâu.', counters };
    const out = send(s.event, on(s));
    if (out.kind === 'through') return { tone: 'red', text: `${THROUGH[s.event]}${s.off.includes('backup') ? '' : ' Log còn ghi lại để bạn phát hiện.'}`, counters };
    return { tone: 'court', text: `${nameOf(out.at)}: ${STOPPED[s.event][out.at]}`, counters };
  },
  Actions: ({ s, set }) => (
    <>
      <Txt v="small" strong>
        Các lớp
      </Txt>
      <Row gap={14}>
        {LAYERS.map((g) => (
          <Toggle key={g} label={nameOf(g)} value={!s.off.includes(g)} onChange={() => set((v) => flip(v, g))} />
        ))}
      </Row>
      <Txt v="small" strong>
        Gửi một sự cố
      </Txt>
      <Row>
        {EVENTS.map((ev) => (
          <Btn key={ev} small kind={s.event === ev ? 'primary' : 'outline'} label={ASK[ev]} onPress={() => set((v) => ({ ...v, event: ev, tick: v.tick + 1 }))} />
        ))}
        <Btn small kind="quiet" label="Bật lại tất cả" onPress={() => set((v) => ({ off: [], event: null, tick: v.tick }))} />
      </Row>
    </>
  ),
});
