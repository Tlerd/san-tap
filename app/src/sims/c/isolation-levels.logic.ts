/** A small model of PostgreSQL MVCC: snapshots, row locks, and a simplified serializable check. */
export type Level = 'rc' | 'rr' | 'ser';
export type Tx = 'A' | 'B';
export type Stmt =
  | { kind: 'read'; rows: string[]; as: string; sql: string }
  | { kind: 'write'; row: string; value: (vars: Record<string, number>) => number | null; sql: string }
  | { kind: 'commit'; sql: string };

export type Scenario = { id: string; label: string; about: string; rows: Record<string, number>; steps: [Tx, Stmt][] };
export type Entry = { tx: Tx; sql: string; result: string; bad?: boolean };
export type Frame = { log: Entry[]; data: Record<string, number>; text: string };
export type Outcome = { frames: Frame[]; data: Record<string, number>; status: Record<Tx, 'committed' | 'aborted' | 'open'>; reads: Record<Tx, number[]>; error: Partial<Record<Tx, string>> };

const read = (rows: string[], as: string, sql: string): Stmt => ({ kind: 'read', rows, as, sql });
const write = (row: string, value: (v: Record<string, number>) => number | null, sql: string): Stmt => ({ kind: 'write', row, value, sql });
const commit: Stmt = { kind: 'commit', sql: 'COMMIT' };

const seats = read(['slots'], 'n', 'SELECT slots FROM match WHERE id = 1');
const onDuty = read(['lan', 'minh'], 'n', 'SELECT count(*) FROM staff WHERE on_duty');

export const SCENARIOS: Scenario[] = [
  {
    id: 'nonrepeatable',
    label: 'Đọc hai lần khác nhau',
    about: 'A đọc số chỗ còn lại hai lần. Ở giữa, B đổi và commit.',
    rows: { slots: 5 },
    steps: [
      ['A', seats],
      ['B', write('slots', () => 4, 'UPDATE match SET slots = 4')],
      ['B', commit],
      ['A', seats],
      ['A', commit],
    ],
  },
  {
    id: 'lost',
    label: 'Lost update',
    about: 'Hai người cùng giữ 1 chỗ: app đọc số chỗ, trừ 1 trong code, rồi ghi lại.',
    rows: { slots: 5 },
    steps: [
      ['A', seats],
      ['B', seats],
      ['A', write('slots', (v) => v.n - 1, 'UPDATE match SET slots = {n-1}')],
      ['B', write('slots', (v) => v.n - 1, 'UPDATE match SET slots = {n-1}')],
      ['A', commit],
      ['B', commit],
    ],
  },
  {
    id: 'skew',
    label: 'Write skew',
    about: 'Luật: luôn còn ít nhất 1 nhân viên trực. Lan và Minh cùng xin nghỉ, mỗi người kiểm tra còn 2 người rồi tự tắt ca của mình.',
    rows: { lan: 1, minh: 1 },
    steps: [
      ['A', onDuty],
      ['B', onDuty],
      ['A', write('lan', (v) => (v.n >= 2 ? 0 : null), "UPDATE staff SET on_duty = false WHERE name = 'lan'")],
      ['B', write('minh', (v) => (v.n >= 2 ? 0 : null), "UPDATE staff SET on_duty = false WHERE name = 'minh'")],
      ['A', commit],
      ['B', commit],
    ],
  },
  {
    id: 'deadlock',
    label: 'Deadlock',
    about: 'A đổi sân 1 rồi sân 2. B đổi sân 2 rồi sân 1.',
    rows: { court1: 100, court2: 100 },
    steps: [
      ['A', write('court1', () => 110, 'UPDATE court SET price = 110 WHERE id = 1')],
      ['B', write('court2', () => 120, 'UPDATE court SET price = 120 WHERE id = 2')],
      ['A', write('court2', () => 110, 'UPDATE court SET price = 110 WHERE id = 2')],
      ['B', write('court1', () => 120, 'UPDATE court SET price = 120 WHERE id = 1')],
      ['A', commit],
      ['B', commit],
    ],
  },
];

export const CONCURRENT = 'could not serialize access due to concurrent update';
export const DEPENDENCY = 'could not serialize access due to read/write dependencies among transactions';
export const DEADLOCK = 'deadlock detected';

type State = { snapshot: number | null; writes: Record<string, number>; readSet: Set<string>; vars: Record<string, number>; pending: Stmt | null };

export function run(s: Scenario, level: Level): Outcome {
  const history = Object.entries(s.rows).map(([row, value]) => ({ row, value, seq: 0, by: null as Tx | null }));
  let seq = 0;
  const fresh = (): State => ({ snapshot: null, writes: {}, readSet: new Set(), vars: {}, pending: null });
  const st: Record<Tx, State> = { A: fresh(), B: fresh() };
  const status: Outcome['status'] = { A: 'open', B: 'open' };
  const reads: Outcome['reads'] = { A: [], B: [] };
  const error: Outcome['error'] = {};
  const locks: Record<string, Tx> = {};
  const log: Entry[] = [];
  const frames: Frame[] = [];

  const latest = (row: string, upTo = Infinity) => history.filter((h) => h.row === row && h.seq <= upTo).at(-1)!;
  const data = () => Object.fromEntries(Object.keys(s.rows).map((r) => [r, latest(r).value]));
  const snap = (entry: Entry, text: string) => {
    log.push(entry);
    frames.push({ log: [...log], data: data(), text });
  };
  const release = (tx: Tx) => {
    for (const row of Object.keys(locks)) if (locks[row] === tx) delete locks[row];
  };
  const abort = (tx: Tx, message: string, sql: string, text: string) => {
    status[tx] = 'aborted';
    error[tx] = message;
    st[tx].pending = null;
    release(tx);
    snap({ tx, sql, result: `ERROR: ${message}`, bad: true }, text);
    wake(tx === 'A' ? 'B' : 'A');
  };
  const wake = (tx: Tx) => {
    const p = st[tx].pending;
    if (!p) return;
    st[tx].pending = null;
    exec(tx, p, true);
  };

  const exec = (tx: Tx, stmt: Stmt, resumed = false) => {
    const me = st[tx];
    const other: Tx = tx === 'A' ? 'B' : 'A';
    if (status[tx] === 'aborted') return snap({ tx, sql: stmt.sql, result: 'ROLLBACK: transaction đã hỏng từ trước', bad: true }, `${tx} đã bị hủy nên COMMIT chỉ còn là ROLLBACK. App phải chạy lại cả transaction từ đầu.`);
    if (me.snapshot === null || level === 'rc') me.snapshot = seq;

    if (stmt.kind === 'read') {
      const values = stmt.rows.map((r) => me.writes[r] ?? latest(r, me.snapshot!).value);
      const value = stmt.rows.length > 1 ? values.reduce((a, b) => a + b, 0) : values[0];
      stmt.rows.forEach((r) => me.readSet.add(r));
      me.vars[stmt.as] = value;
      reads[tx].push(value);
      const stale = stmt.rows.some((r) => latest(r).seq > me.snapshot!);
      return snap(
        { tx, sql: stmt.sql, result: `trả về ${value}` },
        stale
          ? `${tx} vẫn thấy ${value}: snapshot được chụp ở câu lệnh đầu tiên, nên không thấy gì ${other} commit sau đó.`
          : level === 'rc'
            ? `${tx} thấy ${value}. Ở Read Committed mỗi câu lệnh chụp snapshot mới.`
            : `${tx} thấy ${value} trong snapshot của cả transaction.`,
      );
    }

    if (stmt.kind === 'write') {
      const value = stmt.value(me.vars);
      const sql = stmt.sql.replace('{n-1}', String(value));
      if (value === null) return snap({ tx, sql, result: 'app không chạy: kiểm tra không đạt' }, `${tx} thấy không còn đủ người nên không ghi.`);
      const holder = locks[stmt.row];
      if (holder && holder !== tx) {
        me.pending = stmt;
        snap({ tx, sql, result: 'đang chờ row lock...' }, `${tx} muốn ghi dòng mà ${holder} đã ghi nhưng chưa commit, nên phải chờ.`);
        const theirs = st[holder].pending;
        if (theirs?.kind === 'write' && locks[theirs.row] === tx)
          abort(tx, DEADLOCK, sql, `A chờ B và B chờ A: không ai đi tiếp được. PostgreSQL phát hiện vòng chờ và hủy một transaction (ở đây là ${tx}).`);
        return;
      }
      const last = latest(stmt.row);
      if (level !== 'rc' && last.seq > me.snapshot!)
        return abort(tx, CONCURRENT, sql, `Dòng này đã bị ${last.by} sửa và commit sau snapshot của ${tx}. PostgreSQL không cho ghi đè, nó hủy ${tx}.`);
      locks[stmt.row] = tx;
      me.writes[stmt.row] = value;
      return snap(
        { tx, sql, result: 'UPDATE 1' },
        resumed && level === 'rc' ? `Hết chờ. Read Committed ghi tiếp lên bản mới nhất, nhưng giá trị ${value} được app tính từ lần đọc cũ.` : `${tx} giữ row lock trên dòng này tới khi commit. Người khác chưa thấy giá trị mới.`,
      );
    }

    // COMMIT. Simplified serializable check: two concurrent transactions that each wrote what the other read.
    const rival = st[other];
    if (level === 'ser' && status[other] === 'committed') {
      const theyWroteMine = Object.keys(rival.writes).some((r) => me.readSet.has(r) && latest(r).seq > me.snapshot!);
      const iWroteTheirs = Object.keys(me.writes).some((r) => rival.readSet.has(r));
      if (theyWroteMine && iWroteTheirs)
        return abort(tx, DEPENDENCY, stmt.sql, `${tx} đọc thứ ${other} đã sửa, và sửa thứ ${other} đã đọc. Không thứ tự chạy lần lượt nào cho ra kết quả này, nên ${tx} bị hủy.`);
    }
    seq++;
    for (const [row, value] of Object.entries(me.writes)) history.push({ row, value, seq, by: tx });
    status[tx] = 'committed';
    release(tx);
    snap({ tx, sql: stmt.sql, result: 'COMMIT' }, Object.keys(me.writes).length ? `${tx} commit: thay đổi giờ đã nằm trong database, lock được thả.` : `${tx} commit.`);
    wake(other);
  };

  for (const [tx, stmt] of s.steps) exec(tx, stmt);
  return { frames, data: data(), status, reads, error };
}

export function verdict(s: Scenario, o: Outcome): { bad: boolean; text: string } {
  const failed = (['A', 'B'] as const).find((t) => o.error[t]);
  if (s.id === 'deadlock') return { bad: true, text: `Deadlock: ${failed} bị hủy, ${failed === 'A' ? 'B' : 'A'} chạy xong. Mức cô lập nào cũng bị. Cách tránh: luôn khóa các dòng theo cùng một thứ tự.` };
  if (failed) return { bad: false, text: `Database chặn lỗi bằng cách hủy ${failed}. App phải thử lại cả transaction, lần sau sẽ đọc đúng.` };
  if (s.id === 'nonrepeatable')
    return o.reads.A[0] === o.reads.A[1]
      ? { bad: false, text: `A đọc ${o.reads.A[0]} cả hai lần dù database đã là ${o.data.slots}.` }
      : { bad: true, text: `Nonrepeatable read: trong cùng một transaction, A đọc ${o.reads.A[0]} rồi ${o.reads.A[1]}.` };
  if (s.id === 'lost') return { bad: true, text: `Lost update: hai người giữ chỗ nhưng slots là ${o.data.slots}, đúng ra là 3. Cách sửa khác: SET slots = slots - 1, hoặc SELECT ... FOR UPDATE.` };
  return { bad: true, text: 'Write skew: cả hai đều commit và không còn ai trực. Mỗi người ghi một dòng khác nhau nên không có xung đột ghi.' };
}
