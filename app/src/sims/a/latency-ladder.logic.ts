// Bậc độ trễ. Số liệu là ví dụ theo bậc độ lớn, không phải đo trên máy của bạn.
export type LevelId = 'l1' | 'l2' | 'l3' | 'ram' | 'ssd' | 'dc' | 'hdd' | 'wan';
export type Level = { id: LevelId; name: string; ns: number };

export const LEVELS: Level[] = [
  { id: 'l1', name: 'Cache L1', ns: 1 },
  { id: 'l2', name: 'Cache L2', ns: 4 },
  { id: 'l3', name: 'Cache L3', ns: 30 },
  { id: 'ram', name: 'RAM', ns: 100 },
  { id: 'ssd', name: 'Đọc ngẫu nhiên SSD', ns: 100_000 },
  { id: 'dc', name: 'Đi-về trong cùng trung tâm dữ liệu', ns: 500_000 },
  { id: 'hdd', name: 'Đĩa quay (seek)', ns: 10_000_000 },
  { id: 'wan', name: 'Đi-về xuyên lục địa', ns: 150_000_000 },
];

export const level = (id: LevelId) => LEVELS.find((l) => l.id === id)!;
export const SSD_OVER_RAM = level('ssd').ns / level('ram').ns;

/** Vị trí 0..1 trên thang log, từ 0,1 ns tới bậc chậm nhất, để L1 vẫn còn thấy được. */
export function logFraction(ns: number): number {
  const lo = -1;
  const hi = Math.log10(level('wan').ns);
  return Math.max(0, Math.min(1, (Math.log10(ns) - lo) / (hi - lo)));
}

const num = (v: number) => (v >= 10 ? String(Math.round(v)) : String(Math.round(v * 10) / 10).replace('.', ','));

export function realTime(ns: number): string {
  if (ns < 1000) return `${num(ns)} ns`;
  if (ns < 1e6) return `${num(ns / 1e3)} µs`;
  if (ns < 1e9) return `${num(ns / 1e6)} ms`;
  return `${num(ns / 1e9)} s`;
}

/** Nếu 1 ns dài bằng 1 giây thì khoảng này dài bao lâu. */
export function humanTime(ns: number): string {
  const s = ns;
  if (s < 60) return `${num(s)} giây`;
  if (s < 3600) return `${num(s / 60)} phút`;
  if (s < 86400) return `${num(s / 3600)} giờ`;
  if (s < 86400 * 365) return `${num(s / 86400)} ngày`;
  return `${num(s / (86400 * 365))} năm`;
}

export type Guess = 'dung' | 'thap' | 'cao';
/** Đúng khi lệch không quá 2 lần. */
export function judgeGuess(times: number): Guess {
  if (times < SSD_OVER_RAM / 2) return 'thap';
  if (times > SSD_OVER_RAM * 2) return 'cao';
  return 'dung';
}

export type Counts = Partial<Record<LevelId, number>>;
export type Part = { id: LevelId; name: string; count: number; ns: number; share: number };

export function compose(counts: Counts): { total: number; parts: Part[]; dominant: Part | null } {
  const used = LEVELS.filter((l) => (counts[l.id] ?? 0) > 0).map((l) => ({ id: l.id, name: l.name, count: counts[l.id]!, ns: counts[l.id]! * l.ns }));
  const total = used.reduce((a, p) => a + p.ns, 0);
  const parts = used.map((p) => ({ ...p, share: p.ns / total }));
  const dominant = parts.reduce<Part | null>((best, p) => (!best || p.ns > best.ns ? p : best), null);
  return { total, parts, dominant };
}
