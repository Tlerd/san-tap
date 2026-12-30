/** Tám goroutine phục vụ tám request: tính, chờ database, tính tiếp. Đơn vị là nhịp, số ví dụ. */
export const JOBS = 8;
export const IO_TICKS = 3;
export type Cores = 1 | 2 | 4;
/** 'go': goroutine chờ thì rời thread. 'block': thread đứng chờ cùng nó. */
export type Mode = 'go' | 'block';
export type St = 'ready' | 'run' | 'wait' | 'done' | 'cancel';
export type G = { st: St; phase: 0 | 1 | 2; io: number; core: number | null };
export type Sched = {
  cores: Cores;
  mode: Mode;
  mutex: boolean;
  gs: G[];
  queue: number[];
  tick: number;
  joined: number;
  finished: number;
  busy: number;
};

export function initSched(o: { cores?: Cores; mode?: Mode; mutex?: boolean } = {}): Sched {
  return {
    cores: o.cores ?? 1,
    mode: o.mode ?? 'go',
    mutex: o.mutex ?? true,
    gs: Array.from({ length: JOBS }, (): G => ({ st: 'ready', phase: 0, io: 0, core: null })),
    queue: Array.from({ length: JOBS }, (_, i) => i),
    tick: 0,
    joined: 0,
    finished: 0,
    busy: 0,
  };
}

export const settled = (s: Sched): boolean => s.gs.every((g) => g.st === 'done' || g.st === 'cancel');
export const count = (s: Sched, st: St): number => s.gs.filter((g) => g.st === st).length;
export const lost = (s: Sched): number => s.finished - s.joined;
/** Số thread đang kẹt chờ IO. */
export const stuck = (s: Sched): number => s.gs.filter((g) => g.st === 'wait' && g.core !== null).length;

export function step(s: Sched): Sched {
  if (settled(s)) return s;
  const gs = s.gs.map((g) => ({ ...g }));
  const queue = [...s.queue];
  // Thread rảnh lấy phiếu đầu hàng.
  for (let core = 0; core < s.cores && queue.length; core++) {
    if (gs.some((g) => g.core === core)) continue;
    const g = gs[queue.shift()!];
    g.core = core;
    g.st = g.phase === 1 ? 'wait' : 'run';
  }
  const computing = gs.map((g, i) => (g.st === 'run' ? i : -1)).filter((i) => i >= 0);
  // Chờ IO trôi qua trước, để phiếu vừa bắt đầu chờ không bị tính ngay nhịp này.
  gs.forEach((g, i) => {
    if (g.st !== 'wait') return;
    g.io -= 1;
    if (g.io > 0) return;
    g.phase = 2;
    if (g.core === null) {
      g.st = 'ready';
      queue.push(i);
    } else g.st = 'run';
  });
  let done = 0;
  for (const i of computing) {
    const g = gs[i];
    if (g.phase === 0) {
      g.phase = 1;
      g.io = IO_TICKS;
      g.st = 'wait';
      if (s.mode === 'go') g.core = null;
    } else {
      g.st = 'done';
      g.core = null;
      done++;
    }
  }
  // Không khóa: các nhân cùng đọc một giá trị cũ rồi ghi đè nhau.
  const joined = s.joined + (s.mutex ? done : Math.min(done, 1));
  return { ...s, gs, queue, tick: s.tick + 1, joined, finished: s.finished + done, busy: s.busy + computing.length };
}

export function cancel(s: Sched): Sched {
  return { ...s, queue: [], gs: s.gs.map((g) => (g.st === 'done' ? g : { ...g, st: 'cancel', core: null })) };
}
