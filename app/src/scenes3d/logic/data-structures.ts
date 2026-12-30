/** Đi tìm một thứ trong từng cấu trúc dữ liệu: thứ tự ô được xem và chi phí khi n lớn. */
export type Kind = 'array' | 'binary' | 'hash' | 'tree' | 'graph' | 'bloom';
export type Query = 'hit' | 'miss' | 'false';
export type N = 16 | 1000 | 1000000;
export type State = { kind: Kind; query: Query; worst: boolean; n: N; i: number };

export const KINDS: { value: Kind; label: string }[] = [
  { value: 'array', label: 'Mảng' },
  { value: 'binary', label: 'Mảng đã sắp' },
  { value: 'hash', label: 'Bảng băm' },
  { value: 'tree', label: 'Cây tìm kiếm' },
  { value: 'graph', label: 'Đồ thị' },
  { value: 'bloom', label: 'Bloom filter' },
];

export const initial = (p: Record<string, unknown> = {}): State => ({
  kind: KINDS.some((k) => k.value === p.kind) ? (p.kind as Kind) : 'array',
  query: p.query === 'miss' || p.query === 'false' ? p.query : 'hit',
  worst: p.worst === true,
  n: p.n === 1000 || p.n === 1000000 ? p.n : 16,
  i: 0,
});

export const ARRAY = [42, 7, 93, 18, 66, 3, 51, 80, 29, 74, 12, 58, 35, 99, 21, 63];
export const SORTED = [...ARRAY].sort((a, b) => a - b);
const ARRAY_TARGET = { hit: 58, miss: 40, false: 40 } as const;

export const HASH_KEYS = [8, 17, 2, 11, 27, 4, 13, 22, 6, 15, 33, 40];
export const BAD_BUCKET = 3;
export const bucketOf = (key: number, worst: boolean) => (worst ? BAD_BUCKET : key % 8);
const HASH_TARGET = { hit: 33, miss: 19, false: 19 } as const;

/** 15 khóa 10, 20 … 150. Số thứ tự trong dãy đã sắp cũng là số của nút. */
export const TREE_KEYS = Array.from({ length: 15 }, (_, i) => (i + 1) * 10);
const TREE_TARGET = { hit: 130, miss: 75, false: 75 } as const;

export const EDGES: [number, number][] = [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [3, 6], [4, 6], [5, 7], [6, 8], [7, 9], [8, 10]];
/** Người số 11 không nối với ai. */
const GRAPH_TARGET = { hit: 8, miss: 11, false: 11 } as const;

export const BITS = 24;
export const ADDED: Record<string, number[]> = { An: [2, 9, 17], Bình: [5, 9, 20], Chi: [1, 13, 17] };
export const ASK: Record<Query, { name: string; bits: number[] }> = {
  hit: { name: 'An', bits: [2, 9, 17] },
  miss: { name: 'Dũng', bits: [5, 11, 22] },
  false: { name: 'Hà', bits: [1, 9, 20] },
};
export const SET_BITS = new Set(Object.values(ADDED).flat());

export type Trace = { visits: number[]; found: boolean; target: number | string };

export function trace(s: Pick<State, 'kind' | 'query' | 'worst'>): Trace {
  const q = s.query;
  if (s.kind === 'array') {
    const target = ARRAY_TARGET[q];
    const at = ARRAY.indexOf(target);
    return { visits: ARRAY.map((_, i) => i).slice(0, at < 0 ? ARRAY.length : at + 1), found: at >= 0, target };
  }
  if (s.kind === 'binary') {
    const target = ARRAY_TARGET[q];
    const visits: number[] = [];
    let lo = 0;
    let hi = SORTED.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      visits.push(mid);
      if (SORTED[mid] === target) return { visits, found: true, target };
      if (SORTED[mid] < target) lo = mid + 1;
      else hi = mid - 1;
    }
    return { visits, found: false, target };
  }
  if (s.kind === 'hash') {
    const target = HASH_TARGET[q];
    const b = bucketOf(target, s.worst);
    const chain = HASH_KEYS.map((_, i) => i).filter((i) => bucketOf(HASH_KEYS[i], s.worst) === b);
    const at = chain.findIndex((i) => HASH_KEYS[i] === target);
    return { visits: at < 0 ? chain : chain.slice(0, at + 1), found: at >= 0, target };
  }
  if (s.kind === 'tree') {
    const target = TREE_TARGET[q];
    const visits: number[] = [];
    let lo = 0;
    let hi = TREE_KEYS.length - 1;
    while (lo <= hi) {
      // Cây lệch: mỗi nút chỉ có con bên phải, như thêm khóa theo thứ tự tăng dần.
      const node = s.worst ? lo : (lo + hi) >> 1;
      visits.push(node);
      if (TREE_KEYS[node] === target) return { visits, found: true, target };
      if (TREE_KEYS[node] < target) lo = node + 1;
      else if (s.worst) break;
      else hi = node - 1;
    }
    return { visits, found: false, target };
  }
  if (s.kind === 'graph') {
    const target = GRAPH_TARGET[q];
    const seen = [0];
    for (let h = 0; h < seen.length && !seen.includes(target); h++) {
      for (const [a, b] of EDGES) {
        const next = a === seen[h] ? b : b === seen[h] ? a : -1;
        if (next >= 0 && !seen.includes(next)) seen.push(next);
      }
    }
    const at = seen.indexOf(target);
    return { visits: at < 0 ? seen : seen.slice(0, at + 1), found: at >= 0, target };
  }
  const ask = ASK[q];
  const stop = ask.bits.findIndex((b) => !SET_BITS.has(b));
  return { visits: stop < 0 ? ask.bits : ask.bits.slice(0, stop + 1), found: stop < 0, target: ask.name };
}

/** Số bước trong trường hợp xấu (bảng băm tốt: trung bình) khi có n phần tử. */
export function cost(s: Pick<State, 'kind' | 'worst' | 'n'>): number {
  const log = Math.floor(Math.log2(s.n)) + 1;
  if (s.kind === 'binary') return log;
  if (s.kind === 'hash') return s.worst ? s.n : 1;
  if (s.kind === 'tree') return s.worst ? s.n : log;
  if (s.kind === 'bloom') return 3;
  return s.n;
}

export const step = (s: State): State => ({ ...s, i: Math.min(s.i + 1, trace(s).visits.length) });
export const settled = (s: State) => s.i >= trace(s).visits.length;

const fmt = (x: number) => x.toLocaleString('vi-VN');

export function status(s: State): { text: string; tone: 'mark' | 'court' | 'red'; counters: { label: string; value: string }[] } {
  const t = trace(s);
  const done = s.i >= t.visits.length;
  const bytes = Math.ceil((s.n * 9.6) / 8);
  const counters = [
    { label: 'Đã xem trong hình', value: `${s.i}` },
    { label: s.kind === 'hash' && !s.worst ? `Trung bình, n = ${fmt(s.n)}` : `Tệ nhất, n = ${fmt(s.n)}`, value: `${fmt(cost(s))} bước` },
  ];
  if (s.kind === 'bloom') counters.push({ label: 'Mảng bit cho sai 1%', value: bytes < 1000 ? `${bytes} byte` : bytes < 1e6 ? `${fmt(Math.round(bytes / 100) / 10)} KB` : `${fmt(Math.round(bytes / 1e5) / 10)} MB` });
  const big = {
    array: 'Dò mảng là O(n): gấp đôi dữ liệu thì gấp đôi bước.',
    binary: 'Mỗi bước bỏ một nửa, nên là O(log n). Chỉ đúng khi mảng đã sắp.',
    hash: s.worst ? 'Mọi khóa dồn một ô, bảng băm thành một danh sách: O(n).' : 'Hàm băm chỉ thẳng tới một ô: trung bình O(1).',
    tree: s.worst ? 'Cây lệch thành một chuỗi, mỗi bước chỉ bỏ được một nút: O(n).' : 'Mỗi bước bỏ cả một nhánh: O(log n) khi cây cân.',
    graph: 'BFS thăm hết người cách 1 bước rồi mới tới 2 bước. Chi phí O(đỉnh + cạnh).',
    bloom: 'Chỉ xem k bit (ở đây 3), dù đã thêm bao nhiêu tên.',
  }[s.kind];
  const what = s.kind === 'graph' ? `người số ${t.target}` : s.kind === 'bloom' ? `tên ${t.target}` : `khóa ${t.target}`;
  if (s.i === 0) return { text: `Đang tìm ${what}. Bấm Chạy hoặc Một nhịp. ${big}`, tone: 'mark', counters };
  if (!done) return { text: `Đã xem ${s.i} chỗ, chưa xong. ${big}`, tone: 'mark', counters };
  if (s.kind === 'bloom') {
    if (!t.found) return { text: `Gặp một bit còn 0 nên ${t.target} chắc chắn chưa được thêm. Khỏi hỏi database.`, tone: 'court', counters };
    if (s.query === 'false') return { text: `Cả 3 bit đều 1 nhưng Hà chưa hề được thêm: các bit đó do tên khác bật. Đây là false positive, phải hỏi database.`, tone: 'red', counters };
    return { text: `Cả 3 bit đều 1: An có thể đã được thêm. Muốn chắc thì hỏi database.`, tone: 'court', counters };
  }
  return { text: `${t.found ? 'Tìm thấy' : 'Không có'} ${what} sau ${t.visits.length} chỗ. ${big}`, tone: t.found ? 'court' : 'red', counters };
}
