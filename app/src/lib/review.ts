import type { Card, Grade } from './types.ts';

export type ReviewState = { queue: Card[]; flipped: boolean; graded: number; forgot: number; last: { grade: Grade; words: string } | null };
export type ReviewEvent = { type: 'flip' } | { type: 'graded'; grade: Grade; intervalDays: number; dueAt: string; now: number };

export const startReview = (due: Card[]): ReviewState => ({ queue: due, flipped: false, graded: 0, forgot: 0, last: null });

export function reviewStep(s: ReviewState, ev: ReviewEvent): ReviewState {
  if (!s.queue.length) return s;
  if (ev.type === 'flip') return s.flipped ? s : { ...s, flipped: true };
  if (!s.flipped) return s;
  const [card, ...rest] = s.queue;
  // Thẻ quên và còn đến hạn trong hôm nay thì quay lại cuối lượt này.
  const again = ev.grade === 1 && ev.intervalDays < 1;
  return {
    queue: again ? [...rest, card] : rest,
    flipped: false,
    graded: s.graded + 1,
    forgot: s.forgot + (ev.grade === 1 ? 1 : 0),
    last: { grade: ev.grade, words: again ? 'cuối lượt này' : untilWords(ev.dueAt, ev.now) },
  };
}

const DAY = 86_400_000;
const midnight = (ms: number) => {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};

/** "sau 10 phút", "ngày mai", "sau 3 ngày", "sau 2 tuần", "sau 3 tháng". */
export function untilWords(iso: string, now: number): string {
  const at = new Date(iso).getTime();
  if (Number.isNaN(at) || at <= now) return 'ngay bây giờ';
  const days = Math.round((midnight(at) - midnight(now)) / DAY);
  if (days <= 0) {
    const min = Math.max(1, Math.round((at - now) / 60_000));
    return min < 60 ? `sau ${min} phút` : `sau ${Math.round(min / 60)} giờ`;
  }
  if (days === 1) return 'ngày mai';
  if (days < 14) return `sau ${days} ngày`;
  if (days < 60) return `sau ${Math.round(days / 7)} tuần`;
  if (days < 365) return `sau ${Math.round(days / 30)} tháng`;
  return `sau ${Math.round(days / 365)} năm`;
}
