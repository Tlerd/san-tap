import React from 'react';
import { Btn, Row, Toggle, Txt } from '../ui';
import { THREE, V, type Paint } from './engine';
import { EVENTS, LAYERS, send, type Attack, type Guard } from './logic/defense';
import { textOf } from './content';
import { defineScene } from './types';

type S = { off: Guard[]; event: Attack | null; tick: number };

const radius = (i: number) => 3.7 - i * 0.33;
/** Màn hẹp giãn các lớp ra, để mỗi nhãn có chỗ. */
const heights = (narrow: boolean) => (i: number) => 1 + (LAYERS.length - 1 - i) * (narrow ? 0.95 : 0.64);
const COLORS: Paint[] = ['base3', 'violet', 'ink', 'court', 'violet', 'ink', 'court', 'mark'];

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

export const scene = defineScene<S>({
  init: () => ({ off: [], event: null, tick: 0 }),
  build(e) {
    const height = heights(e.narrow);
    e.sheet(8.4, 8.4);
    const parts: Record<string, THREE.Object3D> = {};
    const labelAt: Record<string, THREE.Vector3> = {};
    const solid = {} as Record<Guard, THREE.Mesh>;
    const dashed = {} as Record<Guard, THREE.Group>;
    const stop = {} as Record<Guard, THREE.Mesh>;

    LAYERS.forEach((id, i) => {
      const r = radius(i);
      const y = height(i);
      const g = e.group({ y, part: id });
      parts[id] = g;
      labelAt[id] = V(r, y, 0);
      const ring = new THREE.Mesh(e.geo(`ring${i}`, () => new THREE.TorusGeometry(r, 0.09, 10, 72)), e.mat(COLORS[i]));
      ring.rotation.x = Math.PI / 2;
      ring.castShadow = true;
      g.add(ring);
      solid[id] = ring;
      // Lớp đã tắt: chỉ còn các đoạn đứt, không dựa vào màu.
      const broken = e.group({ parent: g });
      for (let k = 0; k < 18; k++) {
        const a = (k / 18) * Math.PI * 2;
        const d = e.box(0.22, 0.05, 0.05, 'base3', { parent: broken, x: Math.cos(a) * r, z: Math.sin(a) * r, y: -0.025, r: 0.01, shadow: false });
        d.rotation.y = -a - Math.PI / 2;
      }
      dashed[id] = broken;
      stop[id] = e.cyl(r - 0.1, 0.03, 'court', { parent: g, y: -0.015, alpha: 0.35, seg: 56 });
    });
    const data = e.group({ part: 'data' });
    parts.data = data;
    const whole = e.db(0.7, 0.8, 'court', { parent: data });
    const gone = e.db(0.7, 0.8, 'red', { parent: data });
    labelAt.data = V(0, 0, 0.95);

    let sent = 0;
    return {
      parts,
      labelAt,
      view: { az: 0, el: 24 },
      minFocus: 6,
      update(s, first) {
        const out = s.event ? send(s.event, on(s)) : null;
        const harmed = !!s.event && out?.kind === 'through' && (s.event === 'drop' || s.event === 'lost' || s.event === 'hostile');
        whole.visible = !harmed;
        gone.visible = harmed;
        LAYERS.forEach((id) => {
          const off = s.off.includes(id);
          const caught = !!out && out.kind !== 'through' && out.at === id;
          solid[id].visible = !off;
          dashed[id].visible = off;
          stop[id].visible = caught;
          const word = caught ? (out.kind === 'restored' ? 'khôi phục' : 'chặn') : off ? 'tắt' : '';
          e.flag(id, word ? `${nameOf(id)}: ${word}` : nameOf(id), caught ? 'court' : off ? 'muted' : null);
        });
        e.flag('data', nameOf('data'), s.event && out?.kind === 'through' ? 'red' : null);
        if (first || !s.event) e.clearFly('act');
        else if (s.tick !== sent) {
          e.clearFly('act');
          const top = V(0, height(0) + 1.1, 0);
          const bottom = V(0, 1.1, 0);
          // Mất database: thứ di chuyển là bản sao lưu đi xuống, không phải request từ ngoài.
          const from = s.event === 'lost' ? V(0, height(LAYERS.indexOf('backup')), 0) : top;
          const to = s.event === 'lost' ? bottom : out && out.kind !== 'through' ? V(0, height(LAYERS.indexOf(out.at)) + 0.22, 0) : bottom;
          if (s.event !== 'lost' || out?.kind === 'restored') e.fly([from, to], { key: 'act', paint: s.event === 'lost' ? 'court' : 'red', size: 0.42, ms: 1600, lift: 0, keep: true, ball: true });
        }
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
