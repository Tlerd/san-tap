import { redo, type Change, type Stage } from './browser.ts';

export const STAGES: Stage[] = ['html', 'dom', 'style', 'layout', 'paint', 'composite'];

/**
 * Đoạn ống thứ i đi từ tầng i sang tầng sau nó; đoạn cuối đi ra màn hình.
 * Chưa đổi gì thì cả ống chạy (lần dựng đầu). Đã đổi thì chỉ chạy từ chỗ vào tầng đầu tiên phải làm lại.
 */
export function liveSegments(change: Change): boolean[] {
  const dirty = redo(change);
  const from = dirty.length ? Math.max(0, STAGES.indexOf(dirty[0]) - 1) : 0;
  return STAGES.map((_, i) => i >= from);
}
