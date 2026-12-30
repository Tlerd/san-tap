/** Trạng thái và luật của cảnh `replication-log`. Số trong cảnh là số ví dụ. */

export type RepMode = 'lag' | 'clock' | 'failover' | 'multi' | 'hot';

// ---------- lag ----------
export type Rep = { recv: number; replay: number };
export type Lag = {
  head: number;
  a: Rep;
  b: Rep;
  sync: boolean;
  slow: boolean;
  ryw: boolean;
  /** LSN của lần ghi gần nhất của chính người đang xem. */
  mine: number;
  turn: number;
  read: { from: 'a' | 'b' | 'primary'; fresh: boolean } | null;
};

export const startLag = (): Lag => ({ head: 3, a: { recv: 3, replay: 3 }, b: { recv: 3, replay: 3 }, sync: false, slow: true, ryw: false, mine: 3, turn: 0, read: null });

export function write(s: Lag): Lag {
  const head = s.head + 1;
  // Sync ở đây là mức remote_apply với replica-a: đợi nó áp dụng xong mới báo "xong".
  return { ...s, head, mine: head, read: null, a: s.sync ? { recv: head, replay: head } : s.a };
}

/** Một nhịp: mỗi replica áp dụng thêm, rồi nhận thêm. */
export function tick(s: Lag): Lag {
  const move = (r: Rep, take: number, apply: number): Rep => {
    const replay = Math.min(r.recv, r.replay + apply);
    return { recv: Math.min(s.head, r.recv + take), replay };
  };
  return { ...s, a: move(s.a, s.slow ? 1 : 2, 1), b: move(s.b, 2, 2) };
}

export const settledLag = (s: Lag) => s.a.replay === s.head && s.b.replay === s.head;

export function readMine(s: Lag): Lag {
  let from: 'a' | 'b' | 'primary';
  if (s.ryw) from = s.a.replay >= s.mine ? 'a' : s.b.replay >= s.mine ? 'b' : 'primary';
  else from = s.turn % 2 === 0 ? 'a' : 'b';
  const seen = from === 'a' ? s.a.replay : from === 'b' ? s.b.replay : s.head;
  return { ...s, turn: s.turn + 1, read: { from, fresh: seen >= s.mine } };
}

// ---------- failover ----------
export type Failover = {
  head: number;
  /** Vị trí đã nhận của hai replica. */
  a: number;
  b: number;
  dead: boolean;
  chosen: 'a' | 'b' | null;
  fenced: boolean;
  oldBack: boolean;
};

export const startFailover = (): Failover => ({ head: 8, a: 5, b: 7, dead: false, chosen: null, fenced: false, oldBack: false });

export function lost(f: Failover): number {
  return f.chosen ? f.head - f[f.chosen] : 0;
}
export const bestReplica = (f: Failover): 'a' | 'b' => (f.a >= f.b ? 'a' : 'b');
export const splitBrain = (f: Failover) => f.chosen !== null && f.oldBack && !f.fenced;

// ---------- đồng hồ ----------
export type Order = 'clock' | 'lamport';
export type EventRow = { service: string; what: string; real: number; shown: number; lamport: number };

/** Đơn 77: khách hủy, hoàn tiền, gửi tin hủy. `skew` là độ lệch đồng hồ máy thanh toán (giây). */
export function timeline(skew: number, order: Order): EventRow[] {
  const rows: EventRow[] = [
    { service: 'đặt sân', what: 'khách hủy đơn', real: 5.2, shown: 5.2, lamport: 2 },
    { service: 'thanh toán', what: 'hoàn tiền', real: 5.6, shown: 5.6 + skew, lamport: 3 },
    { service: 'thông báo', what: 'gửi tin hủy', real: 5.9, shown: 5.9, lamport: 3 },
  ];
  return rows.sort((a, b) => (order === 'clock' ? a.shown - b.shown : a.lamport - b.lamport || a.service.localeCompare(b.service, 'vi')));
}

export const causalOk = (rows: EventRow[]) => rows[0].what === 'khách hủy đơn';

// ---------- nhiều nơi ghi ----------
export type Row = { note: boolean; phone: boolean };
export type Vec = { s: number; t: number };
export type Multi = {
  linked: boolean;
  vector: boolean;
  site: Row;
  center: Row;
  vs: Vec;
  vc: Vec;
  /** Ai sửa sau cùng, dùng cho luật "người ghi sau thắng". */
  last: 'site' | 'center' | null;
  result: 'none' | 'copied' | 'lost-note' | 'lost-phone' | 'merged' | 'offline';
};

export const startMulti = (): Multi => ({ linked: false, vector: false, site: { note: false, phone: false }, center: { note: false, phone: false }, vs: { s: 0, t: 0 }, vc: { s: 0, t: 0 }, last: null, result: 'none' });

export function compare(a: Vec, b: Vec): 'equal' | 'before' | 'after' | 'concurrent' {
  const le = a.s <= b.s && a.t <= b.t;
  const ge = a.s >= b.s && a.t >= b.t;
  return le && ge ? 'equal' : le ? 'before' : ge ? 'after' : 'concurrent';
}

export function editSite(m: Multi): Multi {
  return { ...m, site: { ...m.site, note: true }, vs: { ...m.vs, s: m.vs.s + 1 }, last: 'site', result: 'none' };
}
export function editCenter(m: Multi): Multi {
  return { ...m, center: { ...m.center, phone: true }, vc: { ...m.vc, t: m.vc.t + 1 }, last: 'center', result: 'none' };
}

export function sync(m: Multi): Multi {
  if (!m.linked) return { ...m, result: 'offline' };
  const rel = compare(m.vs, m.vc);
  if (rel === 'equal') return { ...m, result: 'copied' };
  if (rel === 'before') return { ...m, site: m.center, vs: m.vc, result: 'copied' };
  if (rel === 'after') return { ...m, center: m.site, vc: m.vs, result: 'copied' };
  const max = { s: Math.max(m.vs.s, m.vc.s), t: Math.max(m.vs.t, m.vc.t) };
  if (m.vector) {
    // Hai bên sửa hai cột khác nhau nên trộn được. Nơi trộn (trung tâm) tăng ô của mình.
    const row = { note: m.site.note || m.center.note, phone: m.site.phone || m.center.phone };
    const v = { ...max, t: max.t + 1 };
    return { ...m, site: row, center: row, vs: v, vc: v, result: 'merged' };
  }
  const win = m.last === 'site' ? m.site : m.center;
  return { ...m, site: win, center: win, vs: max, vc: max, result: m.last === 'site' ? 'lost-phone' : 'lost-note' };
}

// ---------- dòng nóng ----------
export const ARRIVALS = 300; // lượt bấm mỗi giây (số ví dụ)
export const POOL = 40;
export type Hot = { hold: 50 | 5; buckets: 1 | 4; selling: boolean };

export const capacity = (h: Hot) => (h.buckets * 1000) / h.hold;
export const piling = (h: Hot) => Math.max(0, ARRIVALS - capacity(h));
/** Số giây tới khi pool cạn, null nếu không cạn. */
export const poolSeconds = (h: Hot) => (piling(h) > 0 ? POOL / piling(h) : null);
