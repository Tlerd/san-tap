// Mô hình G-M-P đơn giản: mỗi P có hàng đợi riêng, chờ IO thì rời P, P rảnh thì "trộm" việc.
export const WORK = 10; // đơn vị thời gian mỗi goroutine (ví dụ)

export type Input = { g: number; p: number; io: number };
export type Tick = {
  run: (number | null)[];
  queues: number[][];
  parked: number[];
  done: number;
  stole: { thief: number; from: number; n: number }[];
};
export type Result = { ticks: Tick[]; cpuUnits: number; ioUnits: number; utilization: number; steals: number };

type G = { id: number; phases: { cpu: boolean; left: number }[]; home: number };

export function phases(io: number): { cpu: boolean; left: number }[] {
  const wait = Math.min(WORK - 2, Math.max(0, Math.round(WORK * io)));
  if (!wait) return [{ cpu: true, left: WORK }];
  const cpu = WORK - wait;
  const first = Math.ceil(cpu / 2);
  return [
    { cpu: true, left: first },
    { cpu: false, left: wait },
    { cpu: true, left: cpu - first },
  ].filter((x) => x.left > 0);
}

export function simulate({ g, p, io }: Input): Result {
  const all: G[] = Array.from({ length: g }, (_, i) => ({ id: i + 1, phases: phases(io), home: 0 }));
  const queues: G[][] = Array.from({ length: p }, () => []);
  queues[0].push(...all); // goroutine mới vào hàng đợi của P đang tạo ra nó
  const cur: (G | null)[] = Array.from({ length: p }, () => null);
  let parked: G[] = [];
  let done = 0;
  let steals = 0;
  let cpuUnits = 0;
  const ticks: Tick[] = [];
  const ioUnits = g * phases(io).filter((x) => !x.cpu).reduce((a, x) => a + x.left, 0);

  while (done < g) {
    const stole: Tick['stole'] = [];
    for (let i = 0; i < p; i++) {
      if (cur[i]) continue;
      if (!queues[i].length) {
        let victim = -1;
        for (let j = 0; j < p; j++) if (j !== i && queues[j].length && (victim < 0 || queues[j].length > queues[victim].length)) victim = j;
        if (victim >= 0) {
          const n = Math.ceil(queues[victim].length / 2);
          queues[i].push(...queues[victim].splice(-n, n));
          stole.push({ thief: i, from: victim, n });
          steals++;
        }
      }
      cur[i] = queues[i].shift() ?? null;
      if (cur[i]) cur[i]!.home = i;
    }
    const run = cur.map((x) => x?.id ?? null);
    const snapshot = { run, queues: queues.map((q) => q.map((x) => x.id)), parked: parked.map((x) => x.id), done, stole };

    // IO đang chờ trôi song song, không chiếm P
    const woke: G[] = [];
    for (const w of parked) if (--w.phases[0].left === 0) woke.push(w);
    parked = parked.filter((w) => w.phases[0].left > 0);
    for (const w of woke) {
      w.phases.shift();
      if (w.phases.length) queues[w.home].push(w);
      else done++;
    }

    for (let i = 0; i < p; i++) {
      const x = cur[i];
      if (!x) continue;
      cpuUnits++;
      if (--x.phases[0].left === 0) {
        x.phases.shift();
        cur[i] = null;
        if (!x.phases.length) done++;
        else parked.push(x);
      }
    }
    ticks.push({ ...snapshot, done });
  }
  return { ticks, cpuUnits, ioUnits, utilization: ticks.length ? cpuUnits / (p * ticks.length) : 0, steals };
}

export const GOROUTINE_KB = 2; // stack khởi đầu của goroutine
export const THREAD_KB = 1024; // stack một thread (ví dụ 1 MB)

export function memoryKB(n: number) {
  return { goroutines: n * GOROUTINE_KB, threads: n * THREAD_KB };
}

export function formatKB(kb: number): string {
  if (kb < 1024) return `${kb} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${Math.round(mb * 10) / 10} MB`.replace('.', ',');
  return `${Math.round((mb / 1024) * 10) / 10} GB`.replace('.', ',');
}
