import { Platform } from 'react-native';
import type { Card, Catalog, Grade, Hit, Lesson, Note, Progress, QuizResult, ReviewQueue, RunResult, StageId, Stats } from './types';

function baseUrl(): string {
  const env = process.env.EXPO_PUBLIC_API_URL;
  if (env) return env.replace(/\/+$/, '');
  if (Platform.OS !== 'web') return 'http://localhost:8088';
  return typeof location !== 'undefined' && location.port === '8081' ? 'http://localhost:8088' : '';
}
const BASE = baseUrl();

export class ApiError extends Error {
  /** 0 nghĩa là không tới được máy chủ. */
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
  get offline() {
    return this.status === 0;
  }
}

const OFFLINE = 'Không kết nối được máy chủ. Hãy chạy máy chủ rồi thử lại.';

async function call<T>(method: string, path: string, body?: unknown, opts?: { keepalive?: boolean }): Promise<T> {
  let res: Response;
  try {
    res = await fetch(BASE + path, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      ...(opts?.keepalive ? { keepalive: true } : null),
    });
  } catch {
    throw new ApiError(0, OFFLINE);
  }
  const text = await res.text();
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    // Trang HTML thay vì JSON: có web server ở đây nhưng không phải API.
    throw new ApiError(res.ok || res.status >= 502 ? 0 : res.status, res.ok || res.status >= 502 ? OFFLINE : `Máy chủ trả lỗi ${res.status}. Hãy xem cửa sổ đang chạy máy chủ để biết lý do.`);
  }
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string } | null)?.error ?? `Máy chủ trả lỗi ${res.status}. Hãy thử lại.`);
  return data as T;
}

const e = encodeURIComponent;
const ex = (id: string, exId: string) => `/api/lessons/${e(id)}/exercises/${e(exId)}`;

export const api = {
  catalog: () => call<Catalog>('GET', '/api/catalog'),
  lesson: (id: string) => call<Lesson>('GET', `/api/lessons/${e(id)}`),
  setStage: (id: string, stage: StageId, done: boolean) => call<Progress>('POST', `/api/lessons/${e(id)}/stage`, { stage, done }),
  submitQuiz: (id: string, answers: number[][]) => call<QuizResult>('POST', `/api/lessons/${e(id)}/quiz`, { answers }),
  saveNote: (id: string, text: string, keepalive = false) => call<Progress>('PUT', `/api/lessons/${e(id)}/note`, { text }, { keepalive }),
  run: (id: string, exId: string, code: string) => call<RunResult>('POST', `${ex(id, exId)}/run`, { code }),
  saveDraft: (id: string, exId: string, code: string, keepalive = false) => call<{ ok: true }>('PUT', `${ex(id, exId)}/draft`, { code }, { keepalive }),
  solution: (id: string, exId: string) => call<{ code: string }>('GET', `${ex(id, exId)}/solution`),
  review: () => call<ReviewQueue>('GET', '/api/review'),
  grade: (card: Card, grade: Grade) => call<{ dueAt: string; intervalDays: number }>('POST', `/api/review/${e(card.id)}`, { grade }),
  notes: () => call<{ notes: Note[] }>('GET', '/api/notes'),
  stats: () => call<Stats>('GET', '/api/stats'),
  search: (q: string) => call<{ hits: Hit[] }>('GET', `/api/search?q=${e(q)}`),
};
