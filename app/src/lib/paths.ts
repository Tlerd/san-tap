import type { LessonRef, RolePath, Track } from './types.ts';

export type Step = { title: string; outcome: string; lessons: LessonRef[] };

/** Ghép mã bài của một hướng với bài trong giáo trình. Mã không còn trong giáo trình thì bỏ. */
export function pathSteps(path: RolePath, tracks: Track[]): Step[] {
  const byId = new Map(tracks.flatMap((t) => t.lessons).map((l) => [l.id, l]));
  return path.steps.map((s) => ({ title: s.title, outcome: s.outcome, lessons: s.lessons.flatMap((id) => byId.get(id) ?? []) }));
}

/** `ready` là số bài đã soạn. `pct` từ 0 tới 1. */
export function summarize(lessons: LessonRef[]) {
  return {
    done: lessons.filter((l) => l.progress.status === 'done').length,
    total: lessons.length,
    ready: lessons.filter((l) => l.available).length,
    pct: lessons.length ? lessons.reduce((s, l) => s + l.progress.pct / 100, 0) / lessons.length : 0,
  };
}

/** Bài đang học dở (nếu thuộc hướng này), không thì bài chưa xong đầu tiên. Bài đang soạn không bao giờ được chọn. */
export function nextInPath(steps: Step[], continueId?: string | null): { lesson: LessonRef; step: number } | null {
  const open = steps.flatMap((s, step) => s.lessons.filter((l) => l.available && l.progress.status !== 'done').map((lesson) => ({ lesson, step })));
  return open.find((x) => x.lesson.id === continueId) ?? open[0] ?? null;
}

/** null nghĩa là "Học tất cả". */
export const pickGoal = (saved: string | null, paths: RolePath[]) => paths.find((p) => p.id === saved) ?? null;
