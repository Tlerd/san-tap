/** Tám việc độc lập, mỗi việc 100 ms. Số ví dụ. */
export const TASKS = 8;
export type Work = 'cpu' | 'io';
export const CPU_MS: Record<Work, number> = { cpu: 100, io: 5 };
export const WAIT_MS: Record<Work, number> = { cpu: 0, io: 95 };

/** Phần tính chia theo nhân, phần chờ chồng lên nhau vì nhân không phải đứng đợi. */
export const wallMs = (w: Work, cores: number): number => Math.ceil(TASKS / cores) * CPU_MS[w] + WAIT_MS[w];
export const speedup = (w: Work, cores: number): number => wallMs(w, 1) / wallMs(w, cores);
