import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nextInPath, pathSteps, pickGoal, summarize } from './paths.ts';
import type { LessonRef, RolePath, Track } from './types.ts';

const lesson = (id: string, status: 'new' | 'learning' | 'done' = 'new', available = true): LessonRef => ({
  id, title: id, minutes: 10, summary: '', available, scenes: [], sims: [],
  progress: { stages: {} as LessonRef['progress']['stages'], quizBest: null, exercisesPassed: 0, exercisesTotal: 0, status, pct: status === 'done' ? 100 : status === 'learning' ? 50 : 0 },
});
const tracks: Track[] = [{ id: 't', title: 'T', level: 'Nền', summary: '', lessons: [lesson('a', 'done'), lesson('b', 'new', false), lesson('c'), lesson('d', 'learning')] }];
const path: RolePath = { id: 'p', title: 'P', summary: '', steps: [{ title: '1', outcome: '', lessons: ['a', 'b', 'gone'] }, { title: '2', outcome: '', lessons: ['c', 'd'] }] };

test('lộ trình: ghép mã bài với bài, bỏ mã lạ', () => {
  const steps = pathSteps(path, tracks);
  assert.deepEqual(steps.map((s) => s.lessons.map((l) => l.id)), [['a', 'b'], ['c', 'd']]);
  assert.deepEqual(summarize(steps.flatMap((s) => s.lessons)), { done: 1, total: 4, ready: 3, pct: 0.375 });
  assert.deepEqual(summarize([]), { done: 0, total: 0, ready: 0, pct: 0 });
});

test('lộ trình: bài tiếp theo không bao giờ là bài đang soạn', () => {
  const steps = pathSteps(path, tracks);
  assert.equal(nextInPath(steps)?.lesson.id, 'c');
  assert.equal(nextInPath(steps)?.step, 1);
  // Đang học dở một bài trong hướng này thì học tiếp bài đó.
  assert.equal(nextInPath(steps, 'd')?.lesson.id, 'd');
  // Bài đang dở nằm ngoài hướng, đã xong, hoặc chưa soạn thì bỏ qua.
  for (const id of ['zz', 'a', 'b']) assert.equal(nextInPath(steps, id)?.lesson.id, 'c');
  assert.equal(nextInPath([{ title: '', outcome: '', lessons: [lesson('x', 'done'), lesson('y', 'new', false)] }]), null);
});

test('lộ trình: hướng đã lưu mà không còn thì học tất cả', () => {
  assert.equal(pickGoal('p', [path])?.id, 'p');
  assert.equal(pickGoal('cu', [path]), null);
  assert.equal(pickGoal('all', [path]), null);
  assert.equal(pickGoal(null, [path]), null);
});
