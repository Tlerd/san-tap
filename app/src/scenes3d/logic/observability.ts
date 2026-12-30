/** Trạng thái và luật của cảnh `observability`: ba tín hiệu, chuỗi log, ứng phó sự cố. */

export type ObsMode = 'trace' | 'log' | 'incident';
export type Slow = 'none' | 'pool' | 'pay';

// ---------- trace, metric, cảnh báo ----------
export const SLO_BUDGET_PCT = 0.1; // SLO 99,9%
export type Alert = 'none' | 'ticket' | 'page-slow' | 'page-fast';

export function burnRate(errPct: number): number {
  return Math.round((errPct / SLO_BUDGET_PCT) * 10) / 10;
}

/** Ba tầng cảnh báo của SRE Workbook: 14,4 gọi ngay, 6 gọi ngay, 1 mở ticket. */
export function alertOf(burn: number): Alert {
  if (burn >= 14.4) return 'page-fast';
  if (burn >= 6) return 'page-slow';
  if (burn >= 1) return 'ticket';
  return 'none';
}

export type Span = { name: string; start: number; ms: number; own: boolean };

/** Một lượt đặt sân (số ví dụ): handler, chờ pool, query, gọi thanh toán. */
export function spans(slow: Slow, propagate: boolean): Span[] {
  const wait = slow === 'pool' ? 3000 : 2;
  const pay = slow === 'pay' ? 2500 : 120;
  return [
    { name: 'handler', start: 0, ms: 5, own: true },
    { name: 'chờ kết nối', start: 5, ms: wait, own: true },
    { name: 'query', start: 5 + wait, ms: 190, own: true },
    // Không chuyền traceparent thì span thanh toán nằm ở một trace khác.
    { name: 'thanh toán', start: 5 + wait + 190, ms: pay, own: propagate },
  ];
}

export function totalMs(slow: Slow): number {
  return spans(slow, true).reduce((a, s) => Math.max(a, s.start + s.ms), 0);
}

export function poolBusy(slow: Slow): number {
  return slow === 'pool' ? 6 : 2;
}

/** 20 route × 5 mã × 12 khoảng × 4 Pod, nhân thêm số giá trị của nhãn user_id. */
export function seriesCount(userLabel: boolean): number {
  const base = 20 * 5 * 12 * 4;
  return userLabel ? base * 10_000 : base;
}

// ---------- chuỗi log ----------
export type Tamper = 'none' | 'middle' | 'tail';
export type LogState = { ship: boolean; chain: boolean; tamper: Tamper };
export type LogOutcome = 'clean' | 'blocked' | 'detected' | 'hidden';

export function logOutcome(s: LogState): LogOutcome {
  if (s.tamper === 'none') return 'clean';
  if (s.ship) return 'blocked'; // app chỉ được ghi thêm ở nơi nhận
  if (s.chain && s.tamper === 'middle') return 'detected';
  return 'hidden'; // cắt đuôi thì phần còn lại của chuỗi vẫn khớp
}

/** Dòng log nào đã biến mất (5 dòng, chỉ số 0..4). */
export function goneLines(s: LogState): number[] {
  if (s.ship || s.tamper === 'none') return [];
  return s.tamper === 'middle' ? [2] : [3, 4];
}

// ---------- ứng phó sự cố ----------
export const CALLS_PER_MIN = 6; // số ví dụ
export type IncidentAction = 'wait' | 'snapshot' | 'lock' | 'restart' | 'delete';
export const ACTION_MIN: Record<IncidentAction, number> = { wait: 1, snapshot: 2, lock: 2, restart: 3, delete: 2 };
export type Incident = { minute: number; lost: number; locked: boolean; snapshot: boolean; damaged: boolean; last: IncidentAction | null };

export const startIncident = (): Incident => ({ minute: 0, lost: 0, locked: false, snapshot: false, damaged: false, last: null });

export function act(i: Incident, a: IncidentAction): Incident {
  const mins = ACTION_MIN[a];
  const destroys = a === 'restart' || a === 'delete';
  return {
    minute: i.minute + mins,
    // Tiền vẫn đi trong lúc làm việc, kể cả trong lúc đang khóa key.
    lost: i.locked ? i.lost : i.lost + CALLS_PER_MIN * mins,
    locked: i.locked || a === 'lock',
    // Đã phá trước khi chụp thì bản chụp sau không còn đủ.
    snapshot: i.snapshot || a === 'snapshot',
    damaged: i.damaged || (destroys && !i.snapshot),
    last: a,
  };
}
