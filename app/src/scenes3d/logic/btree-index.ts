/** Đếm trang phải đọc: bảng 64 đơn trong 16 trang, index B-tree 3 tầng. */

export type IndexKind = 'id' | 'court' | 'time';
export type Query = 'id' | 'court' | 'courtTime' | 'time' | 'middle' | 'report';
export type S = {
  index: IndexKind;
  query: Query;
  plan: 'scan' | 'index';
  /** Index chứa đủ cột cần lấy, khỏi đọc bảng. */
  cover: boolean;
  /** Bảng lưu theo cột (chỉ dùng cho câu báo cáo). */
  columns: boolean;
  /** Số index phải ghi theo khi thêm đơn. */
  indexes: number;
  inserted: number;
  /** Số trang đã đọc. */
  pos: number;
};

export const ROWS = 64;
export const PER_PAGE = 4;
export const PAGES = ROWS / PER_PAGE;
export const PER_LEAF = 8;

/** Thứ tự dòng nằm trên đĩa (theo lúc đặt). Phải giống permutation() trong script Blender. */
export function tableOrder(): number[] {
  const a = Array.from({ length: ROWS }, (_, i) => i);
  let seed = 7;
  for (let i = ROWS - 1; i > 0; i--) {
    seed = (seed * 75 + 74) % 65537;
    const j = seed % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const ORDER = tableOrder();

export type Row = { id: number; court: number; hour: number };
export const rowAt = (slot: number): Row => ({ id: slot + 1, court: (ORDER[slot] % 4) + 1, hour: 6 + Math.floor(ORDER[slot] / 4) });

export function matches(q: Query, slot: number): boolean {
  const r = rowAt(slot);
  if (q === 'id') return r.id === 42;
  if (q === 'court') return r.court === 3;
  if (q === 'courtTime') return r.court === 3 && r.hour >= 18 && r.hour < 20;
  if (q === 'time') return r.hour === 19;
  if (q === 'middle') return slot % 11 === 4;
  return true;
}

/** Vị trí dòng (slot) xếp theo thứ tự của index. */
export function sortedKeys(kind: IndexKind): number[] {
  const key = (slot: number) => {
    const r = rowAt(slot);
    return kind === 'id' ? r.id : kind === 'court' ? r.court * 100 + r.hour : r.hour * 10 + r.court;
  };
  return Array.from({ length: ROWS }, (_, i) => i).sort((a, b) => key(a) - key(b));
}

/** Đoạn khoá liền nhau phải đọc, null nếu index này không thu hẹp được gì. */
export function range(kind: IndexKind, q: Query): { from: number; to: number } | null {
  let test: ((r: Row) => boolean) | null = null;
  if (kind === 'id' && q === 'id') test = (r) => r.id === 42;
  if (kind === 'court' && q === 'court') test = (r) => r.court === 3;
  if (kind === 'court' && q === 'courtTime') test = (r) => r.court === 3 && r.hour >= 18 && r.hour < 20;
  if (kind === 'time' && q === 'time') test = (r) => r.hour === 19;
  if (kind === 'time' && q === 'courtTime') test = (r) => r.hour >= 18 && r.hour < 20;
  if (!test) return null;
  const keys = sortedKeys(kind);
  const hit = keys.map((slot, i) => (test(rowAt(slot)) ? i : -1)).filter((i) => i >= 0);
  return { from: hit[0], to: hit[hit.length - 1] };
}

export type Read =
  | { kind: 'root' }
  | { kind: 'inner'; n: number }
  | { kind: 'leaf'; n: number }
  | { kind: 'page'; n: number }
  | { kind: 'col'; n: number };

export const usesIndex = (s: S) => s.plan === 'index' && range(s.index, s.query) !== null;
export const covered = (s: S) => s.cover && s.index !== 'id';
export const usesColumns = (s: S) => s.columns && s.query === 'report';

const scanPages = (): Read[] => Array.from({ length: PAGES }, (_, n) => ({ kind: 'page' as const, n }));

export function reads(s: S): Read[] {
  if (usesColumns(s)) return [12, 13, 14, 15].map((n) => ({ kind: 'col', n }));
  if (!usesIndex(s)) return scanPages();
  const { from, to } = range(s.index, s.query)!;
  const keys = sortedKeys(s.index);
  const first = Math.floor(from / PER_LEAF);
  const out: Read[] = [{ kind: 'root' }, { kind: 'inner', n: first >> 2 }];
  for (let n = first; n <= Math.floor(to / PER_LEAF); n++) out.push({ kind: 'leaf', n });
  if (!covered(s)) {
    let last = -1;
    for (let i = from; i <= to; i++) {
      const slot = keys[i];
      if (!matches(s.query, slot)) continue;
      const page = Math.floor(slot / PER_PAGE);
      if (page !== last) out.push({ kind: 'page', n: page });
      last = page;
    }
  }
  return out;
}

export const done = (s: S) => s.pos >= reads(s).length;
export const step = (s: S): S => (done(s) ? { ...s, pos: 0 } : { ...s, pos: s.pos + 1 });
export const writesPerInsert = (indexes: number) => 1 + indexes;

export function init(props: Record<string, unknown>): S {
  const pick = <T,>(v: unknown, all: readonly T[], d: T): T => (all.includes(v as T) ? (v as T) : d);
  const query = pick<Query>(props.query, ['id', 'court', 'courtTime', 'time', 'middle', 'report'], 'courtTime');
  return {
    query,
    index: pick<IndexKind>(props.index, ['id', 'court', 'time'], query === 'id' ? 'id' : 'court'),
    plan: pick(props.plan, ['scan', 'index'] as const, 'index'),
    cover: props.cover === true,
    columns: props.columns === true,
    indexes: typeof props.indexes === 'number' ? Math.max(0, Math.min(5, Math.round(props.indexes))) : 1,
    inserted: 0,
    pos: 0,
  };
}
