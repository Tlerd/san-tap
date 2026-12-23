// Hai transaction cùng đặt một sân, mức Read Committed. Hàm step thuần để vẽ và để thử mọi thứ tự.
export type Mode = 'none' | 'lock' | 'constraint';
export type Op = 'BEGIN' | 'LOCK' | 'CHECK' | 'INSERT' | 'COMMIT';
export type Lane = 0 | 1;
export const NAMES = ['An', 'Bình'] as const;

export const ops = (mode: Mode): Op[] => (mode === 'lock' ? ['BEGIN', 'LOCK', 'CHECK', 'INSERT', 'COMMIT'] : ['BEGIN', 'CHECK', 'INSERT', 'COMMIT']);

export const OP_LABEL: Record<Op, string> = {
  BEGIN: 'BEGIN',
  LOCK: 'Khóa sân (FOR UPDATE)',
  CHECK: 'Kiểm tra trùng',
  INSERT: 'INSERT',
  COMMIT: 'COMMIT',
};

export type LaneState = { pc: number; status: 'ready' | 'waiting' | 'committed' | 'refused' | 'error'; saw: 'trong' | 'trung' | null };
export type Row = { lane: Lane; committed: boolean };
export type State = { mode: Mode; lanes: [LaneState, LaneState]; rows: Row[]; lock: Lane | null; note: string };

const fresh = (): LaneState => ({ pc: 0, status: 'ready', saw: null });
export const initial = (mode: Mode): State => ({ mode, lanes: [fresh(), fresh()], rows: [], lock: null, note: 'Sân 3 lúc 19:00 đang trống. Chọn An hoặc Bình để chạy một bước.' });

export const canStep = (s: State, l: Lane) => s.lanes[l].status === 'ready';
export const nextOp = (s: State, l: Lane): Op | null => (s.lanes[l].status === 'ready' || s.lanes[l].status === 'waiting' ? ops(s.mode)[s.lanes[l].pc] : null);
/** Những dòng mà transaction này thấy: đã commit, hoặc của chính nó. */
export const visible = (s: State, l: Lane) => s.rows.filter((r) => r.committed || r.lane === l);
export const doubleBooked = (s: State) => s.rows.filter((r) => r.committed).length > 1;
export const finished = (s: State) => s.lanes.every((x) => x.status !== 'ready' && x.status !== 'waiting');

export function step(state: State, l: Lane): State {
  if (!canStep(state, l)) return state;
  const s: State = { ...state, lanes: [{ ...state.lanes[0] }, { ...state.lanes[1] }], rows: state.rows.map((r) => ({ ...r })) };
  const me = s.lanes[l];
  const o = (1 - l) as Lane;
  const other = s.lanes[o];
  const who = NAMES[l];
  const op = ops(s.mode)[me.pc];
  if (op === 'BEGIN') {
    me.pc++;
    s.note = `${who} mở transaction.`;
  } else if (op === 'LOCK') {
    if (s.lock === o) {
      me.status = 'waiting';
      s.note = `${who} phải CHỜ: ${NAMES[o]} đang giữ khóa dòng của sân 3 tới khi commit.`;
    } else {
      s.lock = l;
      me.pc++;
      s.note = `${who} khóa dòng của sân 3. Ai tới sau sẽ phải chờ.`;
    }
  } else if (op === 'CHECK') {
    const taken = visible(s, l).some((r) => r.lane !== l);
    me.saw = taken ? 'trung' : 'trong';
    if (taken) {
      me.status = 'refused';
      s.note = `${who} thấy booking đã commit của ${NAMES[o]}, trả ErrTaken và rollback.`;
      release(s, l);
    } else {
      me.pc++;
      const hidden = s.rows.some((r) => r.lane === o && !r.committed);
      s.note = hidden ? `${who} thấy "trống" vì dòng của ${NAMES[o]} chưa commit (Read Committed).` : `${who} kiểm tra: khung giờ trống.`;
    }
  } else if (op === 'INSERT') {
    const clash = s.mode === 'constraint' ? s.rows.find((r) => r.lane === o) : undefined;
    if (clash?.committed) {
      fail(s, l);
    } else if (clash) {
      me.status = 'waiting';
      s.note = `INSERT của ${who} đụng dòng chưa commit của ${NAMES[o]}: database bắt ${who} CHỜ xem ${NAMES[o]} commit hay rollback.`;
    } else {
      s.rows.push({ lane: l, committed: false });
      me.pc++;
      s.note = `${who} ghi một dòng. Chỉ ${who} thấy nó cho tới khi commit.`;
    }
  } else {
    for (const r of s.rows) if (r.lane === l) r.committed = true;
    me.status = 'committed';
    s.note = doubleBooked(s) ? `${who} commit. Sân 3 lúc 19:00 bị ĐẶT TRÙNG: cả hai cùng kiểm tra trước khi có ai commit.` : `${who} commit. Mọi người giờ thấy dòng của ${who}.`;
    release(s, l);
    if (other.status === 'waiting' && ops(s.mode)[other.pc] === 'INSERT') {
      fail(s, o);
      s.note = `${who} commit, INSERT đang chờ của ${NAMES[o]} thất bại ngay với lỗi 23P01 (exclusion violation).`;
    }
  }
  return s;
}

function fail(s: State, l: Lane) {
  s.lanes[l].status = 'error';
  s.note = `INSERT của ${NAMES[l]} vi phạm ràng buộc loại trừ: lỗi 23P01, rollback. Đổi thành "vừa có người đặt".`;
}

/** Nhả khóa: người đang chờ nhận khóa và đi tiếp ngay. */
function release(s: State, l: Lane) {
  if (s.lock !== l) return;
  s.lock = null;
  const o = (1 - l) as Lane;
  const other = s.lanes[o];
  if (other.status === 'waiting' && ops(s.mode)[other.pc] === 'LOCK') {
    s.lock = o;
    other.status = 'ready';
    other.pc++;
    s.note += ` ${NAMES[o]} nhận được khóa và đi tiếp.`;
  }
}

export const replay = (mode: Mode, order: Lane[]) => order.reduce(step, initial(mode));

/** Thử mọi thứ tự xen kẽ: làn đang chờ không được chọn. */
export function allInterleavings(mode: Mode): { total: number; doubled: number; example: Lane[] | null } {
  let total = 0;
  let doubled = 0;
  let example: Lane[] | null = null;
  const walk = (s: State, order: Lane[]) => {
    const choices = ([0, 1] as Lane[]).filter((l) => canStep(s, l));
    if (!choices.length) {
      total++;
      if (doubleBooked(s)) {
        doubled++;
        example ??= order;
      }
      return;
    }
    for (const l of choices) walk(step(s, l), [...order, l]);
  };
  walk(initial(mode), []);
  return { total, doubled, example };
}
