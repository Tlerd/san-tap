import React from 'react';
import { Btn, Row, Toggle } from '../ui';
import { V, type FlowHandle, type THREE } from './engine';
import { affected, modules, violations, type DB } from './logic/rings';
import { ringEdges } from './logic/rings-flow';
import { defineScene } from './types';

type S = { db: DB; violated: boolean; swapped: boolean };
const R = [1.6, 3.4, 5.2, 7];
const TOP = [1.7, 1.25, 0.8, 0.35];

/** Vị trí theo vòng và góc, góc 0 là bên phải, 90 là phía trước. */
const at = (layer: number, deg: number) => {
  const r = layer === 0 ? 0 : (R[layer] + R[layer - 1]) / 2;
  const a = (deg * Math.PI) / 180;
  return V(Math.cos(a) * r, TOP[layer], Math.sin(a) * r);
};

const SPOT: Record<string, [number, number]> = {
  booking: [0, 0],
  'book-court': [1, 152],
  'repo-port': [1, 38],
  'http-handler': [2, 154],
  'repo-impl': [2, 31],
  router: [3, 170],
  db: [3, 6],
};
/** Màn hẹp: rải các khối theo chiều dọc để nhãn không đè nhau. */
const SPOT_NARROW: typeof SPOT = {
  booking: [0, 0],
  'book-court': [1, 178],
  'repo-port': [1, 24],
  'http-handler': [2, 142],
  'repo-impl': [2, 54],
  router: [3, 192],
  db: [3, -12],
};
const NAMES: Record<string, string> = {
  booking: 'Booking',
  'book-court': 'BookCourt',
  'repo-port': 'port BookingRepo',
  'http-handler': 'Handler',
  'repo-impl': 'Repo',
  db: 'Database',
};
const BODY_IDS = ['booking', 'book-court', 'repo-port', 'http-handler', 'repo-impl', 'router'] as const;

function meshesOf(obj: THREE.Object3D | null): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  obj?.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) out.push(o as THREE.Mesh);
  });
  return out;
}

export const scene = defineScene<S>({
  model: 'dependency-rings',
  init: (props) => ({
    db: props.db === 'memory' ? 'memory' : 'postgres',
    violated: Boolean(props.violated),
    swapped: Boolean(props.swapped),
  }),
  build(e) {
    const spot = e.narrow ? SPOT_NARROW : SPOT;
    e.sheet(15.6, 15.2);

    const must = (name: string) => {
      const o = e.node(name);
      if (!o) throw new Error(`Thiếu node ${name} trong mô hình`);
      return o;
    };

    ['Entities', 'Use cases', 'Adapters', 'Frameworks, DB'].forEach((t, i) => {
      const p = i === 0 ? V(0, TOP[0], 1.18) : V(0, TOP[i], R[i] - 0.45);
      e.decal(t, i === 0 ? 0.36 : 0.52, i < 2 ? e.c.onInk : 'ink', { x: 0, y: p.y + 0.014, z: p.z, flat: true });
    });

    const parts: Record<string, THREE.Object3D> = {};
    for (const [id, [layer, deg]] of Object.entries(spot)) {
      const o = must(`part:${id}`);
      const p = at(layer, deg);
      o.position.set(p.x, p.y, p.z);
      parts[id] = o;
    }

    // Lưu vật liệu gốc của thân từng khối để đổi sang đỏ khi bị ảnh hưởng bởi việc đổi DB.
    const bodyMeshes: Record<string, { mesh: THREE.Mesh; base: THREE.Material | THREE.Material[] }[]> = {};
    for (const id of BODY_IDS) {
      const node = must(`node:body_${id}`);
      bodyMeshes[id] = meshesOf(node).map((mesh) => ({ mesh, base: mesh.material }));
    }
    const redMat = e.mat('red');

    const pg = must('node:db_postgres');
    const mem = must('node:db_memory');

    const arrows = e.group();
    arrows.userData.pass = true;

    // Tạo sẵn dòng xung cho tất cả các cạnh có thể xuất hiện (sạch, vi phạm, lan truyền ảnh hưởng).
    const edgePoints = (from: string, to: string, lift: number): THREE.Vector3[] => {
      const [la, da] = spot[from];
      const [lb, db] = spot[to];
      const a = at(la, da).add(V(0, 0.46, 0));
      const b = at(lb, db).add(V(0, 0.46, 0));
      const dir = b.clone().sub(a).normalize();
      const p0 = a.clone().addScaledVector(dir, 0.54);
      const p1 = b.clone().addScaledVector(dir, -0.62);
      const mid = p0.clone().add(p1).multiplyScalar(0.5);
      mid.y = Math.max(p0.y, p1.y) + lift;
      return [p0, mid, p1];
    };

    const flowPool = new Map<string, FlowHandle>();
    const ensureFlow = (key: string, from: string, to: string, kind: 'clean' | 'violate' | 'impact'): FlowHandle => {
      const existing = flowPool.get(key);
      if (existing) return existing;
      const lift = kind === 'violate' ? 0.55 : kind === 'impact' ? 0.34 : 0.14;
      const color = kind === 'clean' ? 'mark' : 'red';
      const speed = kind === 'impact' ? 2.4 : kind === 'violate' ? 2.0 : 1.1;
      const width = kind === 'clean' ? 0.042 : 0.062;
      const h = e.flow(edgePoints(from, to, lift), { color, speed, width, on: false });
      flowPool.set(key, h);
      return h;
    };

    let drawn = '';
    return {
      parts,
      view: e.narrow ? { az: 0, el: 60 } : { az: 0, el: 44 },
      minFocus: 4,
      labelAt: Object.fromEntries(
        Object.entries(spot)
          .filter(([id]) => id !== 'booking')
          .map(([id, [l, d]]) => [id, at(l, d).add(V(0, -0.1, 1.18))]),
      ),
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
              const a = at(la, da).add(V(0, 0.44, 0));
              const b = at(lb, db).add(V(0, 0.44, 0));
              const dir = b.clone().sub(a).normalize();
              const wrong = bad.some((v) => v.from === m.id && v.to === to);
              if (m.id === 'repo-impl' && to === 'booking') continue;
              e.arrow(a.addScaledVector(dir, 0.56), b.addScaledVector(dir, -0.64), wrong ? 'red' : 'mark', wrong ? 0.2 : 0.14, arrows);
            }
        }

        // Bật/tắt dòng xung theo cạnh import và vùng lan truyền khi vừa đổi database.
        const activeEdges = ringEdges(s.violated, s.swapped);
        const activeKeys = new Set<string>();
        for (const edge of activeEdges) {
          const k = `${edge.kind}:${edge.from}->${edge.to}`;
          activeKeys.add(k);
          ensureFlow(k, edge.from, edge.to, edge.kind).setOn(true);
        }
        for (const [k, h] of flowPool) {
          if (!activeKeys.has(k)) h.setOn(false);
        }

        const hit = s.swapped ? affected(mods, 'db') : [];
        for (const id of BODY_IDS) {
          const isHit = hit.includes(id);
          for (const item of bodyMeshes[id]) {
            item.mesh.material = isHit ? redMat : item.base;
          }
        }

        const show = s.db === 'postgres' ? pg : mem;
        const hide = show === pg ? mem : pg;
        if (now) {
          hide.visible = false;
          show.visible = true;
          show.position.y = 0;
          show.scale.setScalar(1);
        } else if (!show.visible) {
          e.to(hide, { y: 2.2, s: 0.01 }, 400, () => {
            hide.visible = false;
          });
          show.visible = true;
          show.position.y = 2.2;
          show.scale.setScalar(0.01);
          e.to(show, { y: 0, s: 1 }, 500, undefined, 200);
        }

        for (const [id, name] of Object.entries(NAMES)) {
          const n =
            id === 'db'
              ? s.db === 'postgres'
                ? 'Postgres'
                : 'Map trong RAM'
              : id === 'repo-impl'
                ? s.db === 'postgres'
                  ? 'PostgresRepo'
                  : 'MemoryRepo'
                : name;
          const fix = hit.includes(id) && id !== 'db';
          e.flag(id, fix ? `${n}: sửa` : n, fix ? 'red' : id === 'db' && s.swapped ? 'court' : null);
        }
        e.invalidate();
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
      <Toggle
        label="Vi phạm luật: Booking import thẳng database"
        value={s.violated}
        onChange={(violated) => set((v) => ({ ...v, violated, swapped: false }))}
      />
      <Row>
        <Btn
          small
          kind="primary"
          label={s.db === 'postgres' ? 'Đổi database: Postgres thành RAM' : 'Đổi database: RAM thành Postgres'}
          onPress={() => set((v) => ({ ...v, db: v.db === 'postgres' ? 'memory' : 'postgres', swapped: true }))}
        />
        <Btn small kind="quiet" label="Xoá đánh dấu" disabled={!s.swapped} onPress={() => set((v) => ({ ...v, swapped: false }))} />
      </Row>
    </>
  ),
});
