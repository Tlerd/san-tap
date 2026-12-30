/** Hai giao dịch chạy xen kẽ trên các phiên bản dòng, theo cách PostgreSQL làm. */

export type Scenario = 'double' | 'lost' | 'skew' | 'read' | 'alter';
export type Level = 'rc' | 'rr' | 'ser';
export type S = { scenario: Scenario; level: Level; lock: boolean; pos: number };
export type Who = 'a' | 'b';
export type TxStatus = 'idle' | 'run' | 'wait' | 'done' | 'abort';
export type Version = { row: 0 | 1; text: string; xmin: number; xmax: number; state: 'live' | 'new' | 'dead' | 'gone' };
export type Frame = {
  say: string;
  tone: 'mark' | 'court' | 'red';
  /** Giao dịch vừa làm gì đó, dùng để chạy tín hiệu. */
  actor: Who | 'c' | null;
  a: { status: TxStatus; note: string };
  b: { status: TxStatus; note: string };
  versions: Version[];
  lock: Who | null;
  /** Số phiếu câu lệnh đang xếp hàng. */
  queue: number;
};

export const NAMES: Record<Scenario, [string, string]> = {
  double: ['An', 'Bình'],
  lost: ['An', 'Bình'],
  skew: ['Lan', 'Minh'],
  read: ['Người đọc', 'Chủ sân'],
  alter: ['Báo cáo', 'ALTER TABLE'],
};

export function frames(sc: Scenario, level: Level, lock: boolean): Frame[] {
  const out: Frame[] = [];
  const cur: Omit<Frame, 'say' | 'tone' | 'actor'> = {
    a: { status: 'idle', note: '' },
    b: { status: 'idle', note: '' },
    versions: [],
    lock: null,
    queue: 0,
  };
  const add = (actor: Frame['actor'], say: string, patch: Partial<typeof cur> = {}, tone: Frame['tone'] = 'mark') => {
    Object.assign(cur, patch);
    out.push({ ...cur, versions: cur.versions.map((v) => ({ ...v })), a: { ...cur.a }, b: { ...cur.b }, actor, say, tone });
  };
  const run = (note: string) => ({ status: 'run' as const, note });
  const wait = (note: string) => ({ status: 'wait' as const, note });
  const ok = (note: string) => ({ status: 'done' as const, note });
  const fail = (note: string) => ({ status: 'abort' as const, note });
  const v = (row: 0 | 1, text: string, xmin: number, xmax = 0, state: Version['state'] = 'live'): Version => ({ row, text, xmin, xmax, state });
  const snap = level !== 'rc';

  if (sc === 'lost') {
    cur.versions = [v(0, 'còn 5 chỗ', 90)];
    add(null, 'Trận còn 5 chỗ. An và Bình cùng bấm vào trận. Code đọc số chỗ, trừ 1 trong code, rồi ghi lại.');
    if (lock) {
      add('a', 'An đọc bằng SELECT ... FOR UPDATE: đọc và giữ khoá dòng.', { a: run('đọc: 5'), lock: 'a' });
      add('b', 'Bình cũng đọc FOR UPDATE nên phải đứng chờ. Chưa đọc được gì.', { b: wait('chờ khoá') });
    } else {
      add('a', 'An đọc: còn 5 chỗ.', { a: run('đọc: 5') });
      add('b', 'Bình đọc: cũng còn 5 chỗ.', { b: run('đọc: 5') });
    }
    add('a', 'An ghi 4. PostgreSQL không ghi đè: nó thêm một bản mới, bản cũ vẫn nằm đó.', {
      versions: [v(0, 'còn 5 chỗ', 90, 101), v(0, 'còn 4 chỗ', 101, 0, 'new')],
      a: run('ghi: 4'),
      lock: 'a',
    });
    if (!lock) add('b', 'Bình cũng muốn ghi 4, nhưng dòng đang bị An sửa nên phải chờ.', { b: wait('chờ An') });
    add('a', 'An COMMIT. Bản 4 chỗ thành bản chính thức, khoá được nhả.', {
      versions: [v(0, 'còn 5 chỗ', 90, 101, 'dead'), v(0, 'còn 4 chỗ', 101)],
      a: ok('đã commit'),
      lock: null,
    });
    if (snap) {
      add('b', 'Dòng đã đổi sau bản chụp của Bình. PostgreSQL báo lỗi 40001 và huỷ giao dịch của Bình.', { b: fail('lỗi 40001') }, 'red');
      add('b', 'Code của Bình chạy lại từ đầu: đọc bản mới, còn 4 chỗ.', { b: run('đọc lại: 4'), lock: lock ? 'b' : null });
    } else if (lock) add('b', 'Bình được khoá, đọc bản mới nhất: còn 4 chỗ.', { b: run('đọc: 4'), lock: 'b' });
    if (snap || lock) {
      add('b', 'Bình ghi 3 và COMMIT. Hai người vào, còn đúng 3 chỗ.', {
        versions: [v(0, 'còn 5 chỗ', 90, 101, 'dead'), v(0, 'còn 4 chỗ', 101, 102, 'dead'), v(0, 'còn 3 chỗ', 102)],
        b: ok('đã commit'),
        lock: null,
      }, 'court');
    } else {
      add('b', 'Bình ghi số 4 đã tính từ trước và COMMIT. Hai người vào mà còn 4 chỗ: mất một lần cập nhật.', {
        versions: [v(0, 'còn 5 chỗ', 90, 101, 'dead'), v(0, 'còn 4 chỗ', 101, 102, 'dead'), v(0, 'còn 4 chỗ', 102)],
        b: ok('đã commit'),
      }, 'red');
    }
  } else if (sc === 'skew') {
    const lan = (xmax = 0, state: Version['state'] = 'live') => v(0, 'Lan: đang trực', 80, xmax, state);
    const minh = (xmax = 0, state: Version['state'] = 'live') => v(1, 'Minh: đang trực', 81, xmax, state);
    const lanOff = (state: Version['state']) => v(0, 'Lan: nghỉ', 101, 0, state);
    const minhOff = (state: Version['state']) => v(1, 'Minh: nghỉ', 102, 0, state);
    cur.versions = [lan(), minh()];
    add(null, 'Luật: ca tối còn ít nhất một người trực. Lan và Minh cùng bấm "Xin nghỉ".');
    if (lock) {
      add('a', 'Lan khoá mọi dòng đang trực bằng FOR UPDATE rồi đếm: 2 người.', { a: run('đếm: 2'), lock: 'a' });
      add('b', 'Minh cũng khoá các dòng đó nên phải chờ.', { b: wait('chờ khoá') });
    } else {
      add('a', 'Lan đếm người đang trực trên bản chụp của mình: 2.', { a: run('đếm: 2') });
      add('b', 'Minh đếm trên bản chụp của mình: cũng 2.', { b: run('đếm: 2') });
    }
    add('a', 'Lan tắt ca của chính mình: thêm bản mới cho dòng của Lan.', { versions: [lan(101), minh(), lanOff('new')], a: run('tắt ca Lan') });
    if (!lock) add('b', 'Minh tắt ca của chính mình. Hai người sửa hai dòng khác nhau, không ai chờ ai.', { versions: [lan(101), minh(102), lanOff('new'), minhOff('new')], b: run('tắt ca Minh') });
    add('a', 'Lan COMMIT.', {
      versions: lock ? [lan(101, 'dead'), minh(), lanOff('live')] : [lan(101, 'dead'), minh(102), lanOff('live'), minhOff('new')],
      a: ok('đã commit'),
      lock: null,
    });
    const refused = [lan(101, 'dead'), minh(), lanOff('live')];
    if (lock && !snap) {
      add('b', 'Minh được khoá, PostgreSQL xét lại bản mới nhất: chỉ còn 1 người trực. Minh bị từ chối.', { b: ok('đếm: 1, từ chối') }, 'court');
    } else if (lock || level === 'ser') {
      add('b', lock ? 'Dòng của Lan đã đổi sau bản chụp của Minh. Minh nhận lỗi 40001.' : 'Serializable thấy hai bên đọc và ghi chéo nhau. Minh bị huỷ với lỗi 40001.', { versions: refused, b: fail('lỗi 40001') }, 'red');
      add('b', 'Minh chạy lại từ đầu, đếm được 1 người nên bị từ chối. Ca tối vẫn có Minh.', { b: ok('đếm: 1, từ chối') }, 'court');
    } else {
      add('b', 'Minh cũng COMMIT được. Ca tối không còn ai trực: đây là write skew.', {
        versions: [lan(101, 'dead'), minh(102, 'dead'), lanOff('live'), minhOff('live')],
        b: ok('đã commit'),
      }, 'red');
    }
  } else if (sc === 'read') {
    cur.versions = [v(0, 'giá 200.000đ', 90)];
    add(null, 'Người đọc đọc giá sân hai lần trong một giao dịch. Ở giữa, chủ sân đổi giá.');
    add('a', lock ? 'Đọc lần một bằng FOR UPDATE: 200.000đ, và giữ khoá dòng.' : 'Đọc lần một: 200.000đ.', { a: run('lần 1: 200.000'), lock: lock ? 'a' : null });
    const newer = [v(0, 'giá 200.000đ', 90, 101), v(0, 'giá 250.000đ', 101, 0, 'new')];
    const committed = [v(0, 'giá 200.000đ', 90, 101, 'dead'), v(0, 'giá 250.000đ', 101)];
    if (lock) {
      add('b', 'Chủ sân muốn UPDATE nhưng dòng đang bị khoá, nên phải chờ.', { b: wait('chờ khoá') });
      add('a', 'Đọc lần hai vẫn là 200.000đ. COMMIT và nhả khoá.', { a: ok('lần 2: 200.000'), lock: null }, 'court');
      add('b', 'Giờ chủ sân mới ghi được giá mới và COMMIT.', { versions: committed, b: ok('đã commit') }, 'court');
    } else {
      add('b', 'Chủ sân UPDATE: thêm bản mới. Người đọc không bị chặn, chủ sân cũng không.', { versions: newer, b: run('ghi 250.000') });
      add('b', 'Chủ sân COMMIT.', { versions: committed, b: ok('đã commit') });
      if (snap) add('a', 'Đọc lần hai vẫn thấy 200.000đ: bản chụp chụp từ câu đầu, nên bản cũ còn được giữ.', { a: ok('lần 2: 200.000') }, 'court');
      else add('a', 'Đọc lần hai thấy 250.000đ. Read Committed chụp lại ở mỗi câu lệnh.', { a: ok('lần 2: 250.000') }, 'red');
    }
    add('a', 'Không còn ai cần bản 200.000đ. VACUUM dọn nó để lấy chỗ dùng lại.', { versions: [v(0, 'giá 200.000đ', 90, 101, 'gone'), v(0, 'giá 250.000đ', 101)] }, 'court');
  } else if (sc === 'double') {
    const an = (state: Version['state']) => v(0, 'An: 19:00', 101, 0, state);
    const binh = (state: Version['state']) => v(1, 'Bình: 19:00', 102, 0, state);
    cur.versions = [];
    add(null, 'Sân 3 lúc 19:00 đang trống. Code hỏi "có ai đặt chưa?" rồi mới ghi.');
    if (lock) {
      add('a', 'An khoá dòng của sân 3 (FOR UPDATE), rồi hỏi: trống.', { a: run('thấy: trống'), lock: 'a' });
      add('b', 'Bình cũng khoá dòng sân 3 nên phải chờ.', { b: wait('chờ khoá') });
    } else {
      add('a', 'An hỏi: trống.', { a: run('thấy: trống') });
      add('b', 'Bình hỏi cách đó vài mili giây: cũng trống.', { b: run('thấy: trống') });
    }
    add('a', 'An ghi đơn. Chưa commit thì người khác chưa thấy dòng này.', { versions: [an('new')], a: run('ghi đơn') });
    if (!lock) add('b', 'Bình cũng ghi đơn.', { versions: [an('new'), binh('new')], b: run('ghi đơn') });
    add('a', 'An COMMIT.', { versions: lock ? [an('live')] : [an('live'), binh('new')], a: ok('đã commit'), lock: null });
    if (lock && level === 'rc') {
      add('b', 'Bình được khoá rồi mới hỏi lại: thấy đơn của An. Bình nhận "sân đã có người đặt".', { b: ok('từ chối'), lock: null }, 'court');
    } else if (level === 'ser') {
      add('b', 'Serializable thấy Bình quyết định dựa trên dữ liệu đã cũ. Giao dịch của Bình bị huỷ, lỗi 40001.', { versions: [an('live')], b: fail('lỗi 40001'), lock: null }, 'red');
      add('b', 'Chạy lại từ đầu: giờ Bình thấy đơn của An và nhận "sân đã có người đặt".', { b: ok('từ chối') }, 'court');
    } else {
      if (lock) add('b', 'Bình được khoá, nhưng bản chụp đã chụp từ trước khi An commit. Vẫn thấy "trống" và ghi đơn.', { versions: [an('live'), binh('new')], b: run('ghi đơn'), lock: 'b' }, 'red');
      add('b', 'Bình COMMIT. Một sân, một giờ, hai đơn: đặt trùng.', { versions: [an('live'), binh('live')], b: ok('đã commit'), lock: null }, 'red');
    }
  } else {
    cur.versions = [v(0, 'bảng booking', 90)];
    add(null, 'Một script báo cáo sắp đọc bảng booking trong một giao dịch dài.');
    add('a', 'Báo cáo đọc bảng và giữ khoá đọc tới khi giao dịch kết thúc.', { a: run('đang đọc'), lock: 'a' });
    add('b', 'ALTER TABLE cần khoá độc quyền nên phải đứng chờ báo cáo.', { b: wait(lock ? 'chờ tối đa 1 giây' : 'chờ khoá') });
    add('c', 'SELECT mới của khách đến. Nó xếp sau ALTER, dù chỉ muốn đọc.', { queue: 2 }, 'red');
    if (lock) {
      add('b', 'Hết 1 giây, lock_timeout làm ALTER bỏ cuộc.', { b: fail('hết giờ chờ') });
      add('c', 'Không còn gì chắn đường, các SELECT chạy ngay bên cạnh báo cáo.', { queue: 0 }, 'court');
      add('a', 'Báo cáo xong, COMMIT.', { a: ok('đã commit'), lock: null });
      add('b', 'Chạy lại ALTER: lấy được khoá ngay, thêm cột rồi xong.', { b: ok('đã thêm cột'), versions: [v(0, 'booking + note', 102)] }, 'court');
    } else {
      add('c', 'Khách tiếp tục đến, hàng cứ dài ra. Cả app như đứng.', { queue: 3 }, 'red');
      add('a', 'Mãi sau báo cáo mới xong và nhả khoá.', { a: ok('đã commit'), lock: 'b' });
      add('b', 'ALTER chạy trong vài mili giây, rồi mới tới lượt hàng SELECT.', { b: ok('đã thêm cột'), lock: null, queue: 0, versions: [v(0, 'booking + note', 102)] }, 'court');
    }
  }
  return out;
}

export const current = (s: S): Frame => {
  const f = frames(s.scenario, s.level, s.lock);
  return f[Math.min(s.pos, f.length - 1)];
};
export const done = (s: S) => s.pos >= frames(s.scenario, s.level, s.lock).length - 1;
export const step = (s: S): S => (done(s) ? { ...s, pos: 0 } : { ...s, pos: s.pos + 1 });

export function init(props: Record<string, unknown>): S {
  const pick = <T,>(v: unknown, all: readonly T[], d: T): T => (all.includes(v as T) ? (v as T) : d);
  return {
    scenario: pick<Scenario>(props.scenario, ['double', 'lost', 'skew', 'read', 'alter'], 'lost'),
    level: pick<Level>(props.level, ['rc', 'rr', 'ser'], 'rc'),
    lock: props.lock === true,
    pos: 0,
  };
}
