import { LEVELS, type CacheRun } from './memory.ts';

export type HopProfile = { on: boolean; speed: number; color: 'mark' | 'court' | 'mint' | 'red' };

const HOP_SPEEDS = [3.4, 2.8, 2.2, 1.7, 1.15, 0.85, 0.55] as const;
const HOP_COLORS: HopProfile['color'][] = ['mark', 'mark', 'mark', 'court', 'mint', 'red', 'red'];

/** Trạng thái từng chặng bus từ thanh ghi xuống tầng đang chọn trên tháp bộ nhớ. */
export function towerHopProfiles(levelId: string, active: boolean): HopProfile[] {
  const target = Math.max(0, LEVELS.findIndex((l) => l.id === levelId));
  return HOP_SPEEDS.map((speed, i) => ({
    on: active && i < target,
    speed,
    color: HOP_COLORS[i],
  }));
}

export type CacheBusProfile = { active: boolean; color: 'court' | 'red' | 'mark'; speed: number };

/** Khi trượt cache ở thí nghiệm dòng 64 byte, bus RAM -> Cache sáng đỏ để kéo dòng mới về. */
export function cacheBusProfile(run: CacheRun): CacheBusProfile {
  if (run.i <= 0) return { active: false, color: 'mark', speed: 0 };
  const last = run.order[run.i - 1];
  const res = run.result[last];
  if (res === 'miss') return { active: true, color: 'red', speed: 2.2 };
  return { active: false, color: 'court', speed: 0 };
}
