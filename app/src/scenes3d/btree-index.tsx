import React from 'react';
import { Segmented, Slider, Toggle, Btn, Row, Txt } from '../ui';
import { THREE, V, type FlowHandle, type Paint } from './engine';
import {
  PAGES, PER_PAGE, covered, init, matches, range, reads, rowAt, sortedKeys, step, usesColumns, usesIndex, writesPerInsert,
  type IndexKind, type Query, type Read, type S,
} from './logic/btree-index';
import { defineScene } from './types';

const SQL: Record<Query, string> = {
  id: 'WHERE id = 42',
  court: 'WHERE court_id = 3',
  courtTime: 'WHERE court_id = 3, giờ từ 18h tới trước 20h',
  time: 'WHERE giờ = 19h',
  middle: "WHERE ghi_chu LIKE '%long%'",
  report: 'tính tổng tiền của mọi đơn',
};
const INDEX_NAME: Record<IndexKind, string> = { id: 'khoá chính (id)', court: '(court_id, start_at)', time: '(start_at, court_id)' };
/** Màu theo sân; chiều cao khoá và số chấm cũng cho biết sân, không chỉ màu. */
const COURT: Paint[] = ['violet', 'leaf', 'ink', 'base3'];

const readName = (r: Read, s: S): string => {
  if (r.kind === 'root') return 'Đọc trang gốc';
  if (r.kind === 'inner') return 'Đọc nút trong';
  if (r.kind === 'leaf') return `Đọc lá ${r.n + 1}`;
  if (r.kind === 'col') return `Trang cột tiền ${r.n - 11}/4`;
  const hit = [0, 1, 2, 3].filter((k) => matches(s.query, r.n * PER_PAGE + k)).length;
  return s.query === 'report' ? `Trang bảng ${r.n + 1}` : `Trang bảng ${r.n + 1}: ${hit} đơn khớp`;
};

const paintAll = (o: THREE.Object3D, m: THREE.Material) =>
  o.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) (c as THREE.Mesh).material = m;
  });

export const scene = defineScene<S>({
  model: 'btree-index',
  init,
  viewKey: (s) => `${usesColumns(s)}`,
  reveal: (s, id) =>
    id === 'columns' ? { ...s, query: 'report', columns: true, pos: 0 }
    : id === 'table' ? (usesColumns(s) ? { ...s, columns: false, pos: 0 } : s)
    : id === 'writes' && s.indexes === 0 ? { ...s, indexes: 2 } : s,
  build(e) {
    e.sheet(14, 11.5, { z: -0.4 });
    const must = (name: string) => {
      const o = e.node(name);
      if (!o) throw new Error(`Thiếu node ${name} trong mô hình`);
      return o;
    };
    const list = (n: number, name: string) => Array.from({ length: n }, (_, i) => must(`${name}${i}`));
    const slats = list(64, 'node:slat');
    const keys = list(64, 'node:key');
    const pages = list(PAGES, 'node:page');
    const leaves = list(8, 'node:leaf');
    const inners = list(2, 'node:tree-inner');
    const root = must('node:tree-root');
    const cols = list(16, 'node:colpage');
    const idx = list(5, 'node:idx');
    const colstore = must('node:colstore');
    const pagesAll = must('node:pages');
    const write: FlowHandle | null = e.flows('write')[0] ? e.flow(e.flows('write')[0], { color: 'court', on: false, width: 0.07 }) : null;
    const links = e.flows('link').map((p) => e.flow(p, { color: 'mark', on: false, width: 0.11, speed: 2.4 }));
    const chain = e.flows('leafnext').map((p) => e.flow(p, { color: 'mark', on: false, width: 0.11, speed: 1.6 }));
    const leafPos = leaves.map((_, i) => V((i - 3.5) * 1.5, 0.95, -0.2));
    const pagePos = (n: number) => V(((n % 8) - 3.5) * 1.5, 0.3, 1.35 + Math.floor(n / 8) * 1.95);
    ['id', 'sân', 'giờ', 'tiền'].forEach((t, i) => e.label(`col${i}`, `cột ${t}`, V((i - 1.5) * 2.5, 0.45, 4.3), { prio: 2, owner: colstore }));
    let prevInserted = 0;

    return {
      parts: { root: must('part:root'), inner: must('part:inner'), leaf: must('part:leaf'), table: must('part:table'), writes: must('part:writes'), columns: colstore },
      view: e.narrow ? { az: 0, el: 68 } : { az: 8, el: 50 },
      minFocus: 3.5,
      labelAt: { root: V(-1.6, 2.6, -4.5), inner: V(-4.4, 1.8, -2.8), leaf: V(-5.6, 1, -1.6), table: V(-5.6, 0.4, 4.4), writes: V(4.6, 2.2, -4.35), columns: V(0, 0.8, 0.3) },
      quiet: ['inner'],
      home: () => new THREE.Box3(V(-6, 0, -5), V(6, 2.3, 4.3)),
      update(s, first) {
        const dur = first ? 0 : 350;
        const all = reads(s);
        const seen = all.slice(0, s.pos);
        const cur = s.pos > 0 ? seen[seen.length - 1] : null;
        const column = usesColumns(s);
        colstore.visible = column;
        pagesAll.visible = !column;

        const readPages = new Set(seen.flatMap((r) => (r.kind === 'page' ? [r.n] : [])));
        slats.forEach((o, slot) => {
          const read = readPages.has(Math.floor(slot / PER_PAGE));
          const hit = read && s.query !== 'report' && matches(s.query, slot);
          paintAll(o, e.mat(hit ? 'mark' : read ? (s.query === 'report' ? 'courtSoft' : 'base3') : 'base'));
          o.parent!.position.y = hit ? 0.09 : 0;
        });
        pages.forEach((p, n) => e.to(p, { y: cur?.kind === 'page' && cur.n === n ? 0.32 : readPages.has(n) ? 0.06 : 0 }, dur));

        const order = sortedKeys(s.index);
        const span = usesIndex(s) ? range(s.index, s.query)! : null;
        const leafSeen = new Set(seen.flatMap((r) => (r.kind === 'leaf' ? [r.n] : [])));
        keys.forEach((o, i) => {
          const slot = order[i];
          const court = rowAt(slot).court;
          const hit = span !== null && i >= span.from && i <= span.to && leafSeen.has(i >> 3) && matches(s.query, slot);
          paintAll(o, e.mat(hit ? 'mark' : COURT[court - 1]));
          o.scale.y = 0.5 + court * 0.5;
        });
        e.to(root, { y: cur?.kind === 'root' ? 0.3 : 0 }, dur);
        inners.forEach((o, i) => e.to(o, { y: cur?.kind === 'inner' && cur.n === i ? 0.3 : 0 }, dur));
        leaves.forEach((o, i) => e.to(o, { y: cur?.kind === 'leaf' && cur.n === i ? 0.3 : 0 }, dur));

        const innerSeen = seen.find((r) => r.kind === 'inner') as { n: number } | undefined;
        links.forEach((h, i) => h.setOn(i < 2 ? innerSeen?.n === i : leafSeen.has(i - 2) && span !== null && i - 2 === span.from >> 3));
        chain.forEach((h, i) => h.setOn(leafSeen.has(i + 1) && leafSeen.has(i)));

        e.clearFly('fetch');
        if (cur?.kind === 'page' && span && !first) {
          const from = [...leafSeen].pop()!;
          e.fly([leafPos[from], pagePos(cur.n)], { key: 'fetch', size: 0.3, ms: 500, ball: true });
        }
        const at = !cur ? null
          : cur.kind === 'root' ? V(0, 3, -4.4)
          : cur.kind === 'inner' ? V(cur.n ? 3 : -3, 2.2, -2.7)
          : cur.kind === 'leaf' ? V((cur.n - 3.5) * 1.5, 1.5, -0.7)
          : cur.kind === 'page' ? pagePos(cur.n).setY(0.9)
          : V(3.75, 0.9, 0.9 + (cur.n - 12) * 0.85);
        e.label('now', cur ? readName(cur, s) : null, at ?? undefined, { prio: 9, tone: 'mark' });

        idx.forEach((o, i) => (o.visible = i < s.indexes));
        write?.setOn(s.inserted > 0 && s.pos === 0);
        e.clearFly('insert');
        if (s.inserted > prevInserted) {
          e.fly([V(0.75, 3, 1.35), pagePos(3)], { key: 'insert', size: 0.5, ms: 700, keep: true });
          for (let i = 0; i < s.indexes; i++) e.fly([V(0.75, 3, 1.35), V(4.6, 0.6 + i * 0.34, -3.8)], { key: 'insert', size: 0.4, ms: 700 + i * 150, keep: true });
        }
        prevInserted = s.inserted;
        e.invalidate();
      },
    };
  },
  sim: { step, ms: 650, settled: (s) => s.pos >= reads(s).length },
  status: (s) => {
    const all = reads(s);
    const n = all.length;
    const counters = [
      { label: 'Trang đã đọc', value: `${Math.min(s.pos, n)}/${n}` },
      { label: 'Quét cả bảng', value: `${PAGES} trang` },
      { label: 'Ghi cho 1 đơn mới', value: `${writesPerInsert(s.indexes)} trang` },
    ];
    const say = (text: string, tone: 'mark' | 'court' | 'red' = 'mark') => ({ text, tone, counters });
    if (s.inserted > 0 && s.pos === 0)
      return say(`Thêm một đơn: ghi 1 trang bảng${s.indexes ? ` và thêm vào ${s.indexes} index` : ''}. Index càng nhiều, ghi càng tốn.`, s.indexes > 2 ? 'red' : 'mark');
    if (s.pos < n) {
      if (s.pos > 0) return say(`${readName(all[s.pos - 1], s)}. Đã đọc ${s.pos} trang.`);
      if (usesColumns(s)) return say('Lưu theo cột: mỗi cột nằm ở trang riêng. Câu báo cáo chỉ cần cột tiền. Bấm Chạy.');
      if (s.plan === 'index' && !usesIndex(s)) return say(`${SQL[s.query]}. Index ${INDEX_NAME[s.index]} không thu hẹp được điều kiện này, nên phải quét cả bảng. Bấm Chạy.`, 'red');
      return say(`${SQL[s.query]}, ${usesIndex(s) ? `đi qua index ${INDEX_NAME[s.index]}` : 'quét cả bảng'}. Bấm Chạy để đọc từng trang.`);
    }
    if (usesColumns(s)) return say(`Đọc ${n} trang thay vì ${PAGES}: chỉ lấy cột cần dùng. Đổi lại, sửa từng đơn lẻ sẽ tốn hơn.`, 'court');
    if (s.query === 'report') return say(`Cần mọi đơn nên đọc cả ${PAGES} trang. Index không giúp được gì.`, 'red');
    if (!usesIndex(s))
      return say(s.plan === 'index' ? `Đọc đủ ${PAGES} trang vì index này không dùng được cho điều kiện đó.` : `Quét cả bảng: đọc đủ ${PAGES} trang, kể cả trang không có dòng nào khớp.`, 'red');
    if (n >= PAGES) return say(`Đi qua index tốn ${n} trang, nhiều hơn quét thẳng ${PAGES} trang. Khi cần phần lớn bảng, quét cả bảng rẻ hơn.`, 'red');
    if (covered(s)) return say(`Chỉ ${n} trang. Index đã đủ cột nên không phải đọc bảng.`, 'court');
    const sorted = s.index === 'court' && s.query === 'court' ? ' Khoá đã theo giờ, khỏi sắp lại.' : '';
    return say(`Chỉ ${n} trang thay vì ${PAGES}: đi từ gốc xuống lá, rồi lấy đúng dòng.${sorted}`, 'court');
  },
  Actions: ({ s, set }) => {
    const change = (p: Partial<S>) => set((v) => ({ ...v, ...p, pos: 0, inserted: 0 }));
    return (
      <>
        <Txt v="small" tone="muted">Câu truy vấn</Txt>
        <Segmented<Query> label="Câu truy vấn" value={s.query} onChange={(query) => change({ query })} options={[
          { value: 'id', label: 'Theo id' }, { value: 'court', label: 'Sân 3' }, { value: 'courtTime', label: 'Sân 3, 18h-20h' },
          { value: 'time', label: 'Lúc 19h' }, { value: 'middle', label: "LIKE '%long%'" }, { value: 'report', label: 'Báo cáo' },
        ]} />
        <Txt v="small" tone="muted">Index đang có</Txt>
        <Segmented<IndexKind> label="Index đang có" value={s.index} onChange={(index) => change({ index })} options={[
          { value: 'id', label: 'id' }, { value: 'court', label: 'sân rồi giờ' }, { value: 'time', label: 'giờ rồi sân' },
        ]} />
        <Segmented<S['plan']> label="Cách chạy" value={s.plan} onChange={(plan) => change({ plan })} options={[
          { value: 'index', label: 'Qua index' }, { value: 'scan', label: 'Quét cả bảng' },
        ]} />
        {usesIndex(s) && s.index !== 'id' ? <Toggle label="Index phủ kín: chứa đủ cột cần lấy" value={s.cover} onChange={(cover) => change({ cover })} /> : null}
        {s.query === 'report' ? <Toggle label="Lưu bảng theo cột" value={s.columns} onChange={(columns) => change({ columns })} /> : null}
        <Slider label="Số index phụ trên bảng" value={s.indexes} min={0} max={5} onChange={(indexes) => set((v) => ({ ...v, indexes, inserted: 0 }))} />
        <Row>
          <Btn small label="Thêm một đơn" onPress={() => set((v) => ({ ...v, pos: 0, inserted: v.inserted + 1 }))} />
        </Row>
      </>
    );
  },
});
