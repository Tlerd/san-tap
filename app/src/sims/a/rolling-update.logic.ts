// Rolling update của một Deployment, mô phỏng theo nhịp. Số request và thời gian khởi động là ví dụ.
export const REPLICAS = 4;
export const START = 3; // số nhịp để app thật sự phục vụ được
export const LOAD = 100; // request mỗi nhịp
export const POD_CAP = 25; // mỗi pod xử lý được

export type Config = { surge: number; unavailable: number; readiness: boolean; broken: boolean };
export type Pod = { id: number; v: 1 | 2; age: number };
export type Frame = { t: number; target: 1 | 2; pods: Pod[]; inService: number; serving: number; failed: number; event: string };
export type State = { cfg: Config; target: 1 | 2; pods: Pod[]; nextId: number; history: Frame[] };

export const valid = (c: Pick<Config, 'surge' | 'unavailable'>) => c.surge > 0 || c.unavailable > 0;
export const serves = (p: Pod, c: Config) => p.age >= START && !(p.v === 2 && c.broken);
/** Kubernetes coi pod là Ready: có readiness probe thì phải phục vụ được thật, không thì chỉ cần container đã chạy. */
export const ready = (p: Pod, c: Config) => (c.readiness ? serves(p, c) : p.age >= 1);

function frame(s: Omit<State, 'history'>, t: number, event: string): Frame {
  const inRotation = s.pods.filter((p) => ready(p, s.cfg));
  const share = inRotation.length ? LOAD / inRotation.length : 0;
  const ok = inRotation.reduce((a, p) => a + (serves(p, s.cfg) ? Math.min(share, POD_CAP) : 0), 0);
  return { t, target: s.target, pods: s.pods.map((p) => ({ ...p })), inService: inRotation.length, serving: s.pods.filter((p) => serves(p, s.cfg)).length, failed: Math.round(LOAD - ok), event };
}

export function initial(cfg: Config): State {
  const s = { cfg, target: 2 as const, pods: Array.from({ length: REPLICAS }, (_, i) => ({ id: i + 1, v: 1 as const, age: START })), nextId: REPLICAS + 1 };
  return { ...s, history: [frame(s, 0, 'Đang chạy 4 pod v1. Bạn vừa apply image v2.')] };
}

export const done = (s: State) => s.pods.length === REPLICAS && s.pods.every((p) => p.v === s.target && serves(p, s.cfg) && ready(p, s.cfg));

/** Không tạo, không xóa được gì và không pod nào còn đang khởi động. */
export function stuck(s: State): boolean {
  if (done(s) || !valid(s.cfg) || s.history.length < 2) return false;
  if (s.pods.some((p) => p.age < START)) return false;
  const next = tick(s);
  return next.pods.map((p) => p.id).join() === s.pods.map((p) => p.id).join();
}

export function tick(s: State): State {
  if (!valid(s.cfg) || done(s)) return s;
  const c = s.cfg;
  let pods = s.pods.map((p) => ({ ...p, age: p.age + 1 }));
  let nextId = s.nextId;
  const events: string[] = [];

  const wanted = REPLICAS - pods.filter((p) => p.v === s.target).length;
  const room = REPLICAS + c.surge - pods.length;
  const create = Math.max(0, Math.min(wanted, room));
  for (let i = 0; i < create; i++) pods.push({ id: nextId++, v: s.target, age: 0 });
  if (create) events.push(`tạo ${create} pod v${s.target}`);

  // pod phiên bản kia chưa Ready thì xóa không làm giảm số pod sẵn sàng
  const dead = pods.filter((p) => p.v !== s.target && !ready(p, c));
  let spare = pods.filter((p) => ready(p, c)).length - (REPLICAS - c.unavailable);
  const removed = new Set(dead.map((p) => p.id));
  for (const p of pods) {
    if (spare <= 0) break;
    if (p.v !== s.target && !removed.has(p.id)) {
      removed.add(p.id);
      spare--;
    }
  }
  if (removed.size) events.push(`xóa ${removed.size} pod v${s.target === 2 ? 1 : 2}`);
  pods = pods.filter((p) => !removed.has(p.id));

  const next = { cfg: c, target: s.target, pods, nextId };
  const t = s.history.length;
  const event = events.length ? `Nhịp ${t}: ${events.join(', ')}.` : `Nhịp ${t}: chờ pod mới Ready.`;
  return { ...next, history: [...s.history, frame(next, t, event)] };
}

export function rollback(s: State): State {
  if (s.target === 1) return s;
  const next = { ...s, target: 1 as const };
  const t = s.history.length;
  return { ...next, history: [...s.history, frame(next, t, 'Bạn chạy kubectl rollout undo: đích quay về v1.')] };
}

export const totalFailed = (s: State) => s.history.reduce((a, f) => a + f.failed, 0);

export function runToEnd(s: State, max = 60): State {
  let x = s;
  for (let i = 0; i < max && !done(x) && !stuck(x); i++) x = tick(x);
  return x;
}
