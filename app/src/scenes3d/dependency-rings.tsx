import React from 'react';
import { Btn, Row, Toggle } from '../ui';
import { V, type Paint, type THREE } from './engine';
import { affected, modules, violations, type DB } from './logic/rings';
import { defineScene } from './types';

type S = { db: DB; violated: boolean; swapped: boolean };
const R = [1.6, 3.4, 5.2, 7];
const TOP = [1.7, 1.25, 0.8, 0.35];
const COLOR: Paint[] = ['ink', 'violet', 'inkSoft', 'base'];
/** Vị trí theo vòng và góc, góc 0 là bên phải, 90 là phía trước. */
const at = (layer: number, deg: number) => {
  const r = layer === 0 ? 0 : (R[layer] + R[layer - 1]) / 2;
  const a = (deg * Math.PI) / 180;
  return V(Math.cos(a) * r, TOP[layer], Math.sin(a) * r);
};
const SPOT: Record<string, [number, number]> = { booking: [0, 0], 'book-court': [1, 152], 'repo-port': [1, 38], 'http-handler': [2, 154], 'repo-impl': [2, 31], router: [3, 170], db: [3, 6] };
/** Màn hẹp: rải các khối theo chiều dọc để nhãn không đè nhau. */
const SPOT_NARROW: typeof SPOT = { booking: [0, 0], 'book-court': [1, 178], 'repo-port': [1, 24], 'http-handler': [2, 142], 'repo-impl': [2, 54], router: [3, 192], db: [3, -12] };
const NAMES: Record<string, string> = { booking: 'Booking', 'book-court': 'BookCourt', 'repo-port': 'port BookingRepo', 'http-handler': 'Handler', 'repo-impl': 'Repo', db: 'Database' };

export const scene = defineScene<S>({
  init: () => ({ db: 'postgres', violated: false, swapped: false }),
  build(e) {
    const spot = e.narrow ? SPOT_NARROW : SPOT;
    e.sheet(15.5, 15);
    for (let i = 3; i >= 0; i--) e.cyl(R[i], TOP[i], COLOR[i], { seg: 56 });
    ['Entities', 'Use cases', 'Adapters', 'Frameworks, DB'].forEach((t, i) => {
      const p = i === 0 ? V(0, TOP[0], 1.2) : V(0, TOP[i], R[i] - 0.45);
      e.decal(t, i === 0 ? 0.36 : 0.52, i < 2 ? e.c.onInk : 'ink', { x: 0, y: p.y + 0.012, z: p.z, flat: true });
    });
    const parts: Record<string, THREE.Object3D> = {};
    const skin: Record<string, THREE.Mesh[]> = {};
    for (const [id, [layer, deg]] of Object.entries(spot)) {
      const p = at(layer, deg);
      const g = e.group({ x: p.x, y: p.y, z: p.z, part: id });
      parts[id] = g;
      if (id === 'db') continue;
      skin[id] = id === 'repo-port' ? [e.box(0.95, 0.12, 0.95, 'white', { parent: g }), e.cyl(0.22, 0.4, 'white', { parent: g, y: 0.12 })] : [e.box(id === 'booking' ? 1.2 : 0.95, 0.62, id === 'booking' ? 0.9 : 0.85, 'white', { parent: g, r: 0.12 })];
    }
    const pg = e.group({ parent: parts.db });
    e.db(0.52, 0.95, 'court', { parent: pg });
    const mem = e.group({ parent: parts.db });
    e.box(1, 0.14, 1, 'chip', { parent: mem, r: 0.03 });
    for (const x of [-0.28, 0, 0.28]) e.box(0.12, 0.6, 0.86, 'violet', { parent: mem, x, y: 0.12, r: 0.03 });

    const arrows = e.group();
    arrows.userData.pass = true;
    let drawn = '';
    return {
      parts,
      view: e.narrow ? { az: 0, el: 60 } : { az: 0, el: 44 },
      minFocus: 4,
      labelAt: Object.fromEntries(Object.entries(spot).filter(([id]) => id !== 'booking').map(([id, [l, d]]) => [id, at(l, d).add(V(0, -0.1, 1.15))])),
      update(s, now) {
        const mods = modules(s.violated);
        const bad = violations(mods);
        const key = String(s.violated);
        if (key !== drawn) {
          drawn = key;
          for (const o of [...arrows.children]) o.removeFromParent();
          for (const m of mods)
            for (const to of m.imports) {
              const [la, da] = spot[m.id];
              const [lb, db] = spot[to];
              const a = at(la, da).add(V(0, 0.4, 0));
              const b = at(lb, db).add(V(0, 0.4, 0));
              const dir = b.clone().sub(a).normalize();
              const wrong = bad.some((v) => v.from === m.id && v.to === to);
              // Mũi tên import port và booking của cùng adapter đè lên nhau, chỉ vẽ mũi tên gần.
              if (m.id === 'repo-impl' && to === 'booking') continue;
              e.arrow(a.addScaledVector(dir, 0.52), b.addScaledVector(dir, -0.6), wrong ? 'red' : 'mark', wrong ? 0.2 : 0.14, arrows);
            }
        }
        const hit = s.swapped ? affected(mods, 'db') : [];
        for (const [id, ms] of Object.entries(skin)) for (const m of ms) m.material = e.mat(hit.includes(id) ? 'red' : 'white');
        const show = s.db === 'postgres' ? pg : mem;
        const hide = show === pg ? mem : pg;
        if (now) {
          hide.visible = false;
        } else if (!show.visible) {
          e.to(hide, { y: 2.2, s: 0.01 }, 400, () => (hide.visible = false));
          show.visible = true;
          show.position.y = 2.2;
          show.scale.setScalar(0.01);
          e.to(show, { y: 0, s: 1 }, 500, undefined, 200);
        }
        for (const [id, name] of Object.entries(NAMES)) {
          const n = id === 'db' ? (s.db === 'postgres' ? 'Postgres' : 'Map trong RAM') : id === 'repo-impl' ? (s.db === 'postgres' ? 'PostgresRepo' : 'MemoryRepo') : name;
          const fix = hit.includes(id) && id !== 'db';
          e.flag(id, fix ? `${n}: sửa` : n, fix ? 'red' : id === 'db' && s.swapped ? 'court' : null);
        }
      },
    };
  },
  status: (s) => {
    const mods = modules(s.violated);
    const hit = affected(mods, 'db').filter((x) => x !== 'db');
    const core = hit.filter((id) => mods.find((m) => m.id === id)!.layer < 2);
    const v = violations(mods).length;
    return {
      tone: s.violated ? 'red' : s.swapped ? 'court' : 'mark',
      text: s.violated
        ? s.swapped
          ? 'Booking import thẳng database, nên đổi database làm lõi phải sửa theo. Mọi thứ import Booking cũng bị kéo vào.'
          : 'Mũi tên đỏ đi từ trong ra ngoài. Code vẫn chạy, nhưng lõi giờ phụ thuộc vào thứ hay đổi nhất. Bấm "Đổi database" để thấy giá.'
        : s.swapped
          ? 'Chỉ adapter phải viết lại. Use case gọi qua port nên không biết database đã đổi.'
          : 'Bấm "Đổi database" và đoán trước: những khối nào phải sửa?',
      counters: [
        { label: 'Khối phải xem lại khi đổi DB', value: `${hit.length}/6`, tone: hit.length > 1 ? 'red' : 'court' },
        { label: 'Trong đó thuộc lõi', value: String(core.length), tone: core.length ? 'red' : 'court' },
        { label: 'Import sai chiều', value: String(v), tone: v ? 'red' : 'court' },
      ],
    };
  },
  Actions: ({ s, set }) => (
    <>
      <Toggle label="Vi phạm luật: Booking import thẳng database" value={s.violated} onChange={(violated) => set((v) => ({ ...v, violated, swapped: false }))} />
      <Row>
        <Btn small kind="primary" label={s.db === 'postgres' ? 'Đổi database: Postgres thành RAM' : 'Đổi database: RAM thành Postgres'} onPress={() => set((v) => ({ ...v, db: v.db === 'postgres' ? 'memory' : 'postgres', swapped: true }))} />
        <Btn small kind="quiet" label="Xoá đánh dấu" disabled={!s.swapped} onPress={() => set((v) => ({ ...v, swapped: false }))} />
      </Row>
    </>
  ),
});
