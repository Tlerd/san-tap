/** Luật của cảnh chặn tải: mỗi nhịp là 1 giây. */

export type TgMode = 'bucket' | 'overload' | 'room' | 'breaker' | 'retry';
export type Partner = 'ok' | 'slow' | 'down';
export type Policy = 'none' | 'now' | 'backoff';
export type TgCfg = {
  mode: TgMode;
  rate: number;
  limit: boolean;
  closed: boolean;
  partner: Partner;
  timeout: boolean;
  breaker: boolean;
  policy: Policy;
};
/** Một chỗ worker: còn bao nhiêu nhịp, việc gì, có hỏng không. */
export type Job = { left: number; pay: boolean; fail: boolean; born: number } | null;
export type TgRun = {
  key: string;
  t: number;
  tokens: number;
  queue: number[];
  workers: Job[];
  ok: number;
  rejected: number;
  wasted: number;
  failed: number;
  calls: number[];
  breaker: 'closed' | 'open' | 'half';
  results: boolean[];
  openFor: number;
  /** Lịch gửi lại: mỗi phần tử là nhịp gửi và số lần đã thử. */
  due: { at: number; n: number }[];
  wait: number;
  arrived: number;
  /** Số request được cho qua trong nhịp này. */
  passed: number;
  note: string;
  bad: boolean;
};
export type TgState = TgCfg & { run?: TgRun };

export const BUCKET_CAP = 5;
export const REFILL = 2;
export const WORKERS = 4;
export const QUEUE_MAX = 4;
export const PATIENCE = 3;
export const tgDefaults: TgCfg = { mode: 'bucket', rate: 4, limit: true, closed: false, partner: 'slow', timeout: false, breaker: false, policy: 'now' };

export const tgKey = (s: TgCfg) => [s.mode, s.limit, s.closed, s.partner, s.timeout, s.breaker, s.policy].join('|');

const INTRO: Record<TgMode, string> = {
  bucket: 'Thùng chứa tối đa 5 token, nạp 2 token mỗi giây. Chọn số request mỗi giây rồi bấm Chạy.',
  overload: 'Bốn worker làm được 4 việc mỗi giây. Khách bỏ đi sau 3 giây. Kéo lượng request rồi bấm Chạy.',
  room: '24 người đang chờ ngoài cửa. Mỗi người chiếm một chỗ trong 2 giây. Chọn tốc độ cho vào rồi bấm Chạy.',
  breaker: 'Bốn worker dùng chung cho thanh toán và xem lịch. Chọn tình trạng cổng thanh toán rồi bấm Chạy.',
  retry: '6 request cùng gửi lúc cổng đang sập 5 giây. Chọn cách gửi lại rồi bấm Chạy.',
};

export function tgFresh(s: TgCfg): TgRun {
  return {
    key: tgKey(s), t: 0, tokens: BUCKET_CAP, queue: s.mode === 'room' ? Array<number>(24).fill(0) : [],
    workers: Array<Job>(WORKERS).fill(null), ok: 0, rejected: 0, wasted: 0, failed: 0, calls: [], breaker: 'closed', results: [], openFor: 0,
    due: s.mode === 'retry' ? Array.from({ length: 6 }, () => ({ at: 1, n: 0 })) : [], wait: 0, arrived: 0, passed: 0, note: INTRO[s.mode], bad: false,
  };
}
export const tgRun = (s: TgState): TgRun => (s.run && s.run.key === tgKey(s) ? s.run : tgFresh(s));

export function tgSettled(s: TgState): boolean {
  const r = tgRun(s);
  if (s.mode === 'room') return r.queue.length === 0 && r.workers.every((w) => !w);
  if (s.mode === 'retry') return r.t > 0 && r.due.length === 0;
  return r.t >= 30;
}

export function tgStep(s: TgState): TgState {
  if (tgSettled(s)) return s;
  const p = tgRun(s);
  const run: TgRun = {
    ...p, t: p.t + 1, queue: p.queue.slice(), workers: p.workers.map((w) => (w ? { ...w } : null)),
    calls: p.calls.slice(), results: p.results.slice(), due: p.due.map((d) => ({ ...d })), bad: false,
  };
  ({ bucket, overload, room, breaker, retry })[s.mode](s, run);
  return { ...s, run };
}

function bucket(s: TgCfg, r: TgRun) {
  r.tokens = Math.min(BUCKET_CAP, r.tokens + REFILL);
  const pass = Math.min(s.rate, Math.floor(r.tokens));
  r.tokens -= pass;
  const out = s.rate - pass;
  r.ok += pass;
  r.rejected += out;
  r.arrived = s.rate;
  r.passed = pass;
  r.bad = out > 0;
  r.note = out
    ? `${s.rate} request tới, ${pass} lấy được token. ${out} bị trả 429 kèm Retry-After.`
    : `${s.rate} request tới, đủ token cho tất cả. Còn ${r.tokens} token dự trữ.`;
}

function overload(s: TgCfg, r: TgRun) {
  // Việc của nhịp trước đã xong.
  r.workers = r.workers.map(() => null);
  // Mô hình đóng: người dùng ảo chỉ gửi tiếp khi đã có trả lời.
  const coming = s.closed ? Math.max(0, Math.min(s.rate, WORKERS - r.queue.length)) : s.rate;
  r.arrived = coming;
  let out = 0;
  for (let i = 0; i < coming; i++) {
    if (s.limit && r.queue.length >= WORKERS + QUEUE_MAX) out += 1;
    else r.queue.push(r.t);
  }
  r.rejected += out;
  let late = 0;
  r.wait = 0;
  for (let i = 0; i < WORKERS && r.queue.length; i++) {
    const born = r.queue.shift()!;
    const wait = r.t - born;
    r.wait = Math.max(r.wait, wait);
    r.workers[i] = { left: 1, pay: false, fail: wait > PATIENCE, born };
    if (wait > PATIENCE) late += 1;
    else r.ok += 1;
  }
  r.wasted += late;
  r.bad = late > 0;
  r.note = late
    ? `Chờ ${r.wait} giây, khách đã bỏ đi. ${late} việc làm ra không ai dùng: làm nhiều mà ích ít.`
    : out
      ? `Hàng đầy nên ${out} request bị trả 503 ngay. Ai được nhận thì xong kịp.`
      : s.closed && s.rate > WORKERS
        ? 'Mô hình đóng tự gửi ít đi khi server chậm, nên báo cáo trông đẹp hơn thật.'
        : `${coming} request tới, hàng chờ còn ${r.queue.length}. Chờ lâu nhất ${r.wait} giây.`;
}

function room(s: TgCfg, r: TgRun) {
  r.workers = r.workers.map((w) => (w && w.left > 1 ? { ...w, left: w.left - 1 } : null));
  let inN = 0;
  for (let i = 0; i < WORKERS && inN < s.rate && r.queue.length; i++) {
    if (r.workers[i]) continue;
    r.queue.shift();
    r.workers[i] = { left: 2, pay: false, fail: false, born: r.t };
    inN += 1;
  }
  r.ok += inN;
  r.arrived = inN;
  r.note = `${inN} người nhận vé vào cửa. Còn ${r.queue.length} người, chờ khoảng ${Math.ceil(r.queue.length / Math.min(s.rate, WORKERS / 2))} giây.${s.rate > WORKERS / 2 ? ' Cho vào nhanh hơn cũng vô ích: hết chỗ ngồi.' : ''}`;
}

function breaker(s: TgCfg, r: TgRun) {
  let fastFail = 0;
  const note = (bad: boolean) => {
    if (!s.breaker) return;
    r.results.push(bad);
    if (r.results.length > 4) r.results.shift();
    if (r.breaker === 'half') {
      if (bad) {
        r.breaker = 'open';
        r.openFor = 4;
      } else {
        r.breaker = 'closed';
        r.results = [];
      }
    } else if (r.results.filter(Boolean).length >= 3) {
      r.breaker = 'open';
      r.openFor = 4;
      r.results = [];
    }
  };
  for (let i = 0; i < WORKERS; i++) {
    const w = r.workers[i];
    if (!w) continue;
    w.left -= 1;
    if (w.left > 0) continue;
    if (w.fail) r.failed += 1;
    else r.ok += 1;
    if (w.pay) note(w.fail);
    r.workers[i] = null;
  }
  if (r.breaker === 'open') {
    r.openFor -= 1;
    if (r.openFor <= 0) r.breaker = 'half';
  }
  const free = () => r.workers.findIndex((w) => !w);
  let stuck = 0;
  // Mỗi giây: 2 lượt thanh toán rồi 1 lượt xem lịch.
  for (let k = 0; k < 3; k++) {
    const pay = k < 2;
    if (pay && s.breaker && (r.breaker === 'open' || (r.breaker === 'half' && r.workers.some((w) => w?.pay)))) {
      fastFail += 1;
      r.rejected += 1;
      continue;
    }
    const at = free();
    if (at < 0) {
      if (!pay) {
        stuck += 1;
        r.wasted += 1;
      } else r.failed += 1;
      continue;
    }
    const fail = pay && s.partner !== 'ok';
    const left = !pay || s.partner !== 'slow' ? 1 : s.timeout ? 2 : 8;
    r.workers[at] = { left, pay, fail, born: r.t };
  }
  const busy = r.workers.filter((w) => w && w.pay).length;
  r.arrived = 3;
  r.bad = stuck > 0;
  r.note = stuck
    ? `${busy}/4 worker đang treo chờ cổng thanh toán. Trang xem lịch không liên quan cũng kẹt.`
    : fastFail
      ? `Cầu dao mở: ${fastFail} lượt thanh toán trả lời ngay, không giữ worker. Xem lịch vẫn chạy.`
      : r.breaker === 'half'
        ? 'Cầu dao hé: thử một lời gọi xem cổng đã sống lại chưa.'
        : s.partner === 'ok'
          ? 'Cổng trả lời nhanh, worker rảnh ngay.'
          : `Thanh toán đang lỗi. ${busy}/4 worker giữ lời gọi tới cổng.`;
}

function retry(s: TgCfg, r: TgRun) {
  const up = r.t > 5;
  const now = r.due.filter((d) => d.at <= r.t);
  r.due = r.due.filter((d) => d.at > r.t);
  r.calls.push(now.length);
  r.arrived = now.length;
  now.forEach((d, i) => {
    if (up) {
      r.ok += 1;
      return;
    }
    r.failed += 1;
    if (s.policy === 'now' && d.n < 5) r.due.push({ at: r.t + 1, n: d.n + 1 });
    // Backoff 1, 2, 4 giây, cộng lệch nhau theo từng client (jitter).
    else if (s.policy === 'backoff' && d.n < 4) r.due.push({ at: r.t + 2 ** d.n + ((i + d.n) % 3), n: d.n + 1 });
  });
  r.bad = !up && now.length > 3;
  r.note = now.length
    ? up
      ? `Cổng đã sống. ${now.length} request thành công.`
      : s.policy === 'now'
        ? `Cổng sập, ${now.length} request cùng lỗi và cùng gửi lại ngay: đánh tiếp vào server đang ngã.`
        : s.policy === 'backoff'
          ? `${now.length} request lỗi, mỗi cái hẹn gửi lại lâu dần và lệch nhau.`
          : `${now.length} request lỗi và không gửi lại. Khách phải tự bấm.`
    : `Giây ${r.t}: không ai gọi, cổng được nghỉ.`;
}
