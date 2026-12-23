export type Level = { id: string; name: string; ns: number; size: string; label: string };
/** Cỡ độ lớn, thay đổi theo máy. */
export const LEVELS: Level[] = [
  { id: 'register', name: 'Thanh ghi', ns: 0.3, size: 'vài trăm byte', label: 'dưới 1 ns' },
  { id: 'l1', name: 'L1', ns: 1, size: 'vài chục KB mỗi nhân', label: '1 ns' },
  { id: 'l2', name: 'L2', ns: 4, size: 'khoảng 1 MB mỗi nhân', label: '4 ns' },
  { id: 'l3', name: 'L3', ns: 15, size: 'vài chục MB, các nhân dùng chung', label: '15 ns' },
  { id: 'ram', name: 'RAM', ns: 100, size: 'vài chục GB', label: '100 ns' },
  { id: 'ssd', name: 'SSD', ns: 100_000, size: 'vài TB', label: '100 µs' },
  { id: 'dc', name: 'Mạng cùng datacenter', ns: 500_000, size: 'nhiều máy', label: '500 µs' },
  { id: 'wan', name: 'Mạng xuyên lục địa', ns: 150_000_000, size: 'cả thế giới', label: '150 ms' },
];

/** Đổi 1 ns thành 1 giây để cảm được độ chênh. */
export function humanTime(ns: number): string {
  const s = ns;
  const f = (v: number) => (v < 10 ? Math.round(v * 10) / 10 : Math.round(v)).toLocaleString('vi-VN');
  if (s < 1) return 'chưa tới 1 giây';
  if (s < 60) return `${f(s)} giây`;
  if (s < 3600) return `${f(s / 60)} phút`;
  if (s < 86400) return `${f(s / 3600)} giờ`;
  if (s < 86400 * 365) return `${f(s / 86400)} ngày`;
  return `${f(s / (86400 * 365))} năm`;
}

/** Thời gian bóng đi trên màn hình, thang log để người học không phải đợi. */
export const travelMs = (ns: number): number => Math.round(700 + 480 * Math.log10(Math.max(1, ns)));

export const LINE_BYTES = 64;
export const ELEM_BYTES = 8;
export const PER_LINE = LINE_BYTES / ELEM_BYTES;

export type CacheRun = { order: number[]; i: number; cache: number[]; capacity: number; hits: number; misses: number; result: ('hit' | 'miss' | null)[]; random: boolean };

/** Hoán vị cố định (LCG chu kỳ đủ), để mọi lần chạy cho cùng kết quả. */
export function shuffled(n: number, seed = 7): number[] {
  const a = Array.from({ length: n }, (_, i) => i);
  let x = seed;
  for (let i = n - 1; i > 0; i--) {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    const j = x % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function initRun(random: boolean, n = 64, capacity = 2): CacheRun {
  return { order: random ? shuffled(n) : Array.from({ length: n }, (_, i) => i), i: 0, cache: [], capacity, hits: 0, misses: 0, result: Array(n).fill(null), random };
}

/** Đọc một phần tử. Trượt thì kéo cả dòng 64 byte vào cache, đẩy dòng lâu chưa dùng nhất ra (LRU). */
export function readNext(r: CacheRun): CacheRun {
  if (r.i >= r.order.length) return r;
  const el = r.order[r.i];
  const line = Math.floor(el / PER_LINE);
  const hit = r.cache.includes(line);
  const cache = [line, ...r.cache.filter((l) => l !== line)].slice(0, r.capacity);
  const result = [...r.result];
  result[el] = hit ? 'hit' : 'miss';
  return { ...r, i: r.i + 1, cache, hits: r.hits + (hit ? 1 : 0), misses: r.misses + (hit ? 0 : 1), result };
}
export const runNs = (r: CacheRun): number => r.hits * 1 + r.misses * 100;
