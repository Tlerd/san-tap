export type StageId = 'doan' | 'hieu' | 'lam-theo' | 'tu-code' | 'nho-lai' | 'giai-thich';
export type ReadStageId = 'doan' | 'hieu' | 'lam-theo';
export type Level = 'Nền' | 'Junior' | 'Middle' | 'Senior';

export type Progress = {
  stages: Record<StageId, boolean>;
  quizBest: number | null;
  exercisesPassed: number;
  exercisesTotal: number;
  status: 'new' | 'learning' | 'done';
  pct: number;
};

export type LessonRef = {
  id: string;
  title: string;
  minutes: number;
  summary: string;
  available: boolean;
  scenes: string[];
  sims: string[];
  progress: Progress;
};

export type Track = { id: string; title: string; level: Level; summary: string; lessons: LessonRef[] };
export type Today = { continueLesson: { id: string; title: string; trackTitle: string } | null; dueCount: number; streak: number; minutesToday: number };
export type RolePath = { id: string; title: string; summary: string; steps: { title: string; outcome: string; lessons: string[] }[] };
/** `paths` có thể thiếu khi máy chủ còn là bản cũ. */
export type Catalog = { tracks: Track[]; today: Today; paths?: RolePath[] };

export type Source = { title: string; url: string; kind: 'docs' | 'book' | 'paper' | '200lab' | 'monsport' };

export type Block =
  | { type: 'h2' | 'h3'; text: string }
  | { type: 'p'; text: string }
  | { type: 'quote'; text: string }
  | { type: 'ul' | 'ol'; items: string[] }
  | { type: 'table'; header: string[]; rows: string[][] }
  | { type: 'code'; lang: string; title?: string; text: string }
  | { type: 'predict'; q: string; options: { text: string; correct: boolean }[]; why: string }
  | { type: 'sim' | 'scene'; id: string; props: Record<string, unknown>; task: string }
  | { type: 'walk'; lang: string; title: string; text: string; steps: WalkStep[] }
  | { type: 'parsons'; lang: string; prompt: string; lines: string[] }
  | { type: 'monsport'; path: string; blocks: Block[] }
  | { type: 'pitfall'; title: string; blocks: Block[] }
  | { type: 'key'; blocks: Block[] };
export type WalkStep = { from: number; to: number; text: string };
export type BlockOf<T extends Block['type']> = Extract<Block, { type: T }>;

export type QuizItem = { kind: 'single' | 'multi' | 'number'; q: string; options?: string[]; unit?: string };
export type QuizResult = {
  score: number;
  total: number;
  items: { correct: boolean; answer: number[] | null; number?: number; why: string }[];
  progress: Progress;
};

export type Exercise = {
  id: string;
  title: string;
  kind: 'go' | 'file' | 'sql' | 'js';
  file: string;
  lang: string;
  level: number;
  prompt: Block[];
  hints: string[];
  starter: string;
  draft: string | null;
  attempts: number;
  passed: boolean;
  solutionUnlocked: boolean;
};

export type RunResult = {
  passed: boolean;
  tests: { name: string; passed: boolean; message: string }[];
  compileError: string | null;
  output: string;
  timedOut: boolean;
  durationMs: number;
  progress: Progress;
  solutionUnlocked: boolean;
};

export type Lesson = LessonRef & {
  track: { id: string; title: string; level: Level };
  goals: string[];
  sources: Source[];
  stages: { id: ReadStageId; blocks: Block[] }[];
  quiz: QuizItem[];
  exercises: Exercise[];
  note: string;
  prev?: { id: string; title: string } | null;
  next?: { id: string; title: string } | null;
};

export type Card = { id: string; lessonId: string; lessonTitle: string; trackTitle: string; front: string; back: string; reps: number };
export type Grade = 1 | 2 | 3 | 4;
export type ReviewQueue = { due: Card[]; dueCount: number; nextDueAt?: string | null };
export type Note = { lessonId: string; title: string; text: string; updatedAt: string };
export type Stats = {
  streak: number;
  days: { date: string; count: number }[];
  lessonsDone: number;
  lessonsTotal: number;
  exercisesPassed: number;
  exercisesTotal: number;
  cardsTotal: number;
  dueCount: number;
};
export type Hit = { lessonId: string; title: string; track: string; snippet: string };
