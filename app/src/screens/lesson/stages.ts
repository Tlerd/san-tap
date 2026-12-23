import type { Lesson, StageId } from '@/lib/types';

export const STAGES: { id: StageId; name: string; does: string }[] = [
  { id: 'doan', name: 'Đoán', does: 'Đoán trước khi được giải thích' },
  { id: 'hieu', name: 'Hiểu', does: 'Nắm cơ chế từng bước' },
  { id: 'lam-theo', name: 'Làm theo', does: 'Đi qua một ví dụ mẫu' },
  { id: 'tu-code', name: 'Tự code', does: 'Viết code cho test xanh' },
  { id: 'nho-lai', name: 'Nhớ lại', does: 'Trả lời khi không nhìn bài' },
  { id: 'giai-thich', name: 'Giải thích', does: 'Nói lại bằng lời của bạn' },
];

export const isStage = (s: unknown): s is StageId => STAGES.some((x) => x.id === s);
export const firstOpen = (l: Lesson): StageId => STAGES.find((s) => !l.progress.stages[s.id])?.id ?? 'doan';
export type LessonUpdate = (f: (l: Lesson) => Lesson) => void;
export const NOTE_MIN = 80;
export const QUIZ_PASS = 0.8;
