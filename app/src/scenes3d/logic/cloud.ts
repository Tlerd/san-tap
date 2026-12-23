/** Mất một zone, và máy ảo luôn chạy so với serverless trên một đường tải trong ngày. Số ví dụ. */
export const ZONES = 3;
export const NEED = 3;

/** Mỗi bản chạy gánh 1/3 tải. Triển khai 1 zone: cả 3 bản ở zone A. Triển khai 3 zone: 2 bản mỗi zone để mất một zone vẫn đủ. */
export const instancesPerZone = (spread: 1 | 3): number[] => (spread === 1 ? [NEED, 0, 0] : [2, 2, 2]);
export function serving(spread: 1 | 3, down: number | null): { alive: number; pctCapacity: number; up: boolean } {
  const alive = instancesPerZone(spread).reduce((a, n, z) => a + (z === down ? 0 : n), 0);
  return { alive, pctCapacity: Math.min(100, Math.round((alive / NEED) * 100)), up: alive >= NEED };
}

/** Tải theo giờ, đơn vị là số bản cần để phục vụ. Cao vào buổi tối, giờ người ta đặt sân. */
export const LOAD: number[] = [0, 0, 0, 0, 0, 1, 1, 2, 2, 2, 1, 2, 2, 1, 1, 2, 3, 5, 7, 8, 7, 4, 2, 1];
export type Scaling = 'vm' | 'serverless';
export type Hour = { load: number; capacity: number; idle: number; cold: number; dropped: number };

export function simulate(mode: Scaling, vmCount = 5): Hour[] {
  let prev = 0;
  return LOAD.map((load) => {
    const capacity = mode === 'vm' ? vmCount : load;
    const cold = mode === 'vm' ? 0 : Math.max(0, load - prev);
    prev = capacity;
    return { load, capacity, idle: Math.max(0, capacity - load), cold, dropped: Math.max(0, load - capacity) };
  });
}
export function totals(h: Hour[]): { paid: number; idle: number; cold: number; dropped: number } {
  return h.reduce((a, x) => ({ paid: a.paid + x.capacity, idle: a.idle + x.idle, cold: a.cold + x.cold, dropped: a.dropped + x.dropped }), { paid: 0, idle: 0, cold: 0, dropped: 0 });
}
