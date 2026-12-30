/** Đường đi của một trang web: build, tải trang, cache, render React, dữ liệu, trợ năng và test. Mọi số là số ví dụ. */
export type Mode = 'build' | 'load' | 'offline' | 'react' | 'data' | 'a11y' | 'test';
export type Opts = {
  mode: Mode;
  ssr: boolean;
  jsKb: number;
  dataMs: number;
  split: boolean;
  changed: boolean;
  networkFirst: boolean;
  offline: boolean;
  keyById: boolean;
  generation: boolean;
  button: boolean;
  waitState: boolean;
  replyMs: number;
};
export type Channel = 'build' | 'deploy' | 'data' | 'net' | 'local' | 'a11y' | 'test';
export type Tone = 'mark' | 'court' | 'red';
export type Line = { t: string; k: 'text' | 'ok' | 'bad' | 'off' | 'ghost' };
export type Frame = {
  links: Channel[];
  screen: Line[];
  note: string;
  tone: Tone;
  /** Số chunk bundler đã sinh ra. */
  chunks: number;
  /** Lời trình đọc màn hình đọc. */
  reader?: string;
  finger?: boolean;
};

export const DEFAULTS: Opts = { mode: 'load', ssr: true, jsKb: 200, dataMs: 400, split: true, changed: false, networkFirst: false, offline: false, keyById: false, generation: false, button: false, waitState: false, replyMs: 700 };

const NET = 100;
const MS_PER_KB = 4;
/** Lúc khách thấy nội dung và lúc bấm được. */
export function times(o: Pick<Opts, 'ssr' | 'jsKb' | 'dataMs'>) {
  const js = NET + o.jsKb * MS_PER_KB;
  const data = NET + o.dataMs;
  return o.ssr ? { seen: data, usable: data + js } : { seen: NET + js + data, usable: NET + js + data };
}
export const WAIT_FIXED = 500;
export const WAIT_LIMIT = 5000;
export const testResult = (o: Pick<Opts, 'waitState' | 'replyMs'>) =>
  o.waitState ? { pass: o.replyMs <= WAIT_LIMIT, took: Math.min(o.replyMs, WAIT_LIMIT) } : { pass: o.replyMs <= WAIT_FIXED, took: WAIT_FIXED };

const t = (s: string, k: Line['k'] = 'text'): Line => ({ t: s, k });
const f = (note: string, screen: Line[], links: Channel[] = [], o: Partial<Frame> = {}): Frame => ({ note, screen, links, tone: 'mark', chunks: 0, ...o });
const ms = (n: number) => `${n.toLocaleString('vi-VN')}ms`;

function build(o: Opts): Frame[] {
  const n = o.split ? 3 : 1;
  const files = (changed: boolean) =>
    o.split
      ? [t('index-4f3a.js'), t(changed ? 'admin-9c1e.js (mới)' : 'admin-77b2.js', changed ? 'ok' : 'text'), t('vendor-a0d5.js')]
      : [t(changed ? 'index-c81d.js (mới)' : 'index-4f3a.js', changed ? 'bad' : 'text')];
  const out = [
    f('Bạn viết TSX và TypeScript. Trình duyệt không hiểu trực tiếp hai thứ này.', [t('App.tsx'), t('Admin.tsx'), t('package.json')]),
    f('Transpile đổi sang JavaScript. Kiểu bị xóa, nên phải chạy tsc riêng để kiểm kiểu.', [t('tsc --noEmit: xanh', 'ok'), t('App.js'), t('Admin.js')], ['build']),
    f('Tree shaking bỏ phần export không ai import.', [t('formatOld(): bỏ', 'off'), t('formatPrice(): giữ', 'ok')], ['build']),
    f(o.split ? 'Dynamic import tách trang quản trị thành chunk riêng. Người chơi không phải tải nó.' : 'Không tách chunk: ai vào trang cũng tải cả phần quản trị.', files(false), ['build'], { chunks: n }),
    f('Tên file có hash của nội dung. Server cho trình duyệt cache rất lâu, còn index.html phải hỏi lại.', [t('index.html: hỏi lại'), ...files(false)], ['deploy'], { chunks: n, tone: 'court' }),
  ];
  if (o.changed)
    out.push(
      f(
        o.split ? 'Sửa một dòng ở trang quản trị: chỉ chunk đó đổi tên. Khách tải lại đúng một file.' : 'Sửa một dòng ở trang quản trị: cả gói đổi tên. Khách phải tải lại hết.',
        files(true),
        ['build', 'deploy'],
        { chunks: n, tone: o.split ? 'court' : 'red' },
      ),
    );
  return out;
}

function load(o: Opts): Frame[] {
  const { seen, usable } = times(o);
  const blank = [t('(trang trắng)', 'ghost')];
  const content = (k: Line['k']) => [t('Sân Cầu Giấy'), t('19:00 còn trống'), t('[ Đặt ]', k)];
  if (o.ssr)
    return [
      f('Trình duyệt xin trang. Màn hình còn trắng.', blank, ['net']),
      f('Server hỏi database rồi tự dựng HTML.', blank, ['data']),
      f(`HTML có sẵn nội dung tới ở ${ms(seen)}. Khách đọc được, nhưng nút chưa gắn sự kiện.`, content('off'), ['net']),
      f(`JavaScript ${o.jsKb}kB đang tải. Bấm “Đặt” lúc này không ăn.`, content('off'), ['net']),
      f(`Hydrate xong ở ${ms(usable)}: React gắn sự kiện vào HTML có sẵn. Giờ mới bấm được.`, content('ok'), ['local'], { tone: 'court' }),
    ];
  return [
    f('Trình duyệt xin trang. Server trả HTML gần như rỗng.', blank, ['net']),
    f(`Chờ tải ${o.jsKb}kB JavaScript. Màn hình vẫn trắng.`, blank, ['net'], { tone: 'red' }),
    f('JavaScript chạy, vẽ khung chờ rồi mới gọi API lấy dữ liệu.', [t('Sân ...', 'ghost'), t('đang tải ...', 'ghost')], ['net', 'data']),
    f(`Dữ liệu về ở ${ms(seen)}. Lúc này khách vừa thấy vừa bấm được.`, content('ok'), ['data', 'net'], { tone: 'court' }),
  ];
}

function offline(o: Opts): Frame[] {
  const page = (v: number, k: Line['k'] = 'text') => [t(`Lịch hôm nay v${v}`, k), t('19:00 An')];
  const out = [f('Lần trước: service worker đã giữ bản v1. Server vừa triển khai bản v2.', page(1), ['local'])];
  if (!o.networkFirst)
    out.push(f('Cache-first cho HTML: có trong cache thì trả luôn, không ai hỏi server. Khách kẹt ở v1.', page(1, 'bad'), ['local'], { tone: 'red' }));
  else if (o.offline) out.push(f('Network-first: hỏi server thất bại, nên trả bản v1 đã lưu. Vẫn xem được lịch.', page(1, 'off'), ['local'], { tone: 'mark' }));
  else out.push(f('Network-first: hỏi server trước, nhận bản v2 rồi cất vào cache.', page(2, 'ok'), ['net', 'local'], { tone: 'court' }));
  const v = o.networkFirst && !o.offline ? 2 : 1;
  if (o.offline)
    out.push(
      f('Bấm “Khách đã tới” khi mất mạng: lệnh và khóa idempotency được lưu trong máy.', [...page(v), t('1 thao tác chờ gửi', 'off')], ['local']),
      f('Có mạng lại: gửi lệnh với đúng khóa cũ, nên gửi lại cũng không tạo lệnh trùng.', [...page(v), t('Đã gửi', 'ok')], ['net', 'data'], { tone: 'court' }),
    );
  else out.push(f('Bấm “Khách đã tới” khi có mạng: lệnh đi thẳng tới server.', [...page(v), t('Đã gửi', 'ok')], ['net', 'data'], { tone: 'court' }));
  return out;
}

function react(o: Opts): Frame[] {
  const before = [t('An  [Sân đang sửa]')];
  const after = o.keyById ? [t('Bình  [ ]'), t('An  [Sân đang sửa]', 'ok')] : [t('Bình  [Sân đang sửa]', 'bad'), t('An  [ ]')];
  return [
    f('Chủ sân đang gõ lý do vào dòng của An.', before),
    f('Trigger: yêu cầu mới của Bình tới, state đổi và chèn lên đầu danh sách.', before, ['net']),
    f(o.keyById ? 'Render: React so theo key là id, nên biết dòng của An chỉ dời xuống.' : 'Render: key là vị trí, nên React tưởng dòng số 0 vẫn là dòng cũ.', before, ['local']),
    f(
      o.keyById ? 'Commit: chỉ chèn thêm một dòng vào DOM. Chữ ở lại với An.' : 'Commit: React đổi tên trên dòng cũ và giữ state của nó. Chữ của An nhảy sang Bình.',
      after,
      ['local'],
      { tone: o.keyById ? 'court' : 'red' },
    ),
  ];
}

function data(o: Opts): Frame[] {
  const free = [t('19:00 còn trống')];
  const taken = [t('19:00 đã đặt', 'ok')];
  return [
    f('Mở trang: bản sao trong cache đã cũ vẫn hiện ngay.', [...free, t('(bản cũ)', 'ghost')], ['local']),
    f('Đồng thời tải lại ngầm. Request A đọc database lúc giờ còn trống.', free, ['net', 'data']),
    f('Bạn đặt sân xong. Cache đánh dấu khóa này là cũ.', [t('Đã đặt 19:00', 'ok')], ['net', 'data']),
    o.generation
      ? f('Response A về trễ, mang số thế hệ cũ, nên bị bỏ.', taken, ['net'], { tone: 'court' })
      : f('Response A về trễ, mang dữ liệu trước khi đặt. Cache tin là mới: 19:00 lại hiện trống.', [t('19:00 còn trống', 'bad')], ['net'], { tone: 'red' }),
    f('Lần tải lại sau cùng đọc đúng dữ liệu ở server.', taken, ['net', 'data'], { tone: 'court' }),
  ];
}

function a11y(o: Opts): Frame[] {
  const slot = (k: Line['k']) => [t('Chọn giờ'), t(o.button ? '[ 19:00 ]' : '19:00', k)];
  return [
    f(o.button ? 'HTML gửi tới có ô giờ là thẻ button.' : 'HTML gửi tới có ô giờ là thẻ div gắn onClick. Nhìn y như nút.', slot('text'), ['net']),
    f('Trình duyệt dựng thêm cây trợ năng để trình đọc màn hình đọc.', slot('text'), ['a11y'], { reader: o.button ? '19:00, nút' : '19:00' }),
    f(o.button ? 'Phím Tab dừng ở nút, khung focus hiện ra.' : 'Phím Tab nhảy qua ô này, vì div không nhận focus.', slot(o.button ? 'ok' : 'off'), ['a11y'], { tone: o.button ? 'mark' : 'red', reader: o.button ? '19:00, nút' : '(bỏ qua)' }),
    f(
      o.button ? 'Nhấn Enter: đặt được. Vùng role="status" đọc tin mới cho người không nhìn thấy.' : 'Nhấn Enter không có gì xảy ra. Người dùng bàn phím không đặt được sân.',
      o.button ? [t('Đã đặt 19:00', 'ok')] : slot('bad'),
      ['a11y'],
      { tone: o.button ? 'court' : 'red', reader: o.button ? 'Đã đặt 19:00' : '(im lặng)' },
    ),
  ];
}

function test_(o: Opts): Frame[] {
  const r = testResult(o);
  const ask = [t('[ Gửi yêu cầu ]')];
  return [
    f('Test tìm nút theo vai trò và tên, như người dùng tìm.', ask, ['test'], { finger: true }),
    f(`Bấm nút. Server trả lời sau ${ms(o.replyMs)}.`, [t('Đang gửi ...', 'ghost')], ['net', 'data']),
    f(
      o.waitState ? 'Test nhìn màn hình liên tục, đi tiếp ngay khi chữ hiện, tối đa 5 giây.' : `Test ngủ đúng ${ms(WAIT_FIXED)} rồi mới nhìn, dù chữ hiện sớm hay muộn.`,
      r.took < o.replyMs ? [t('Đang gửi ...', 'ghost')] : [t('Chờ xác nhận', 'ok')],
      ['test'],
    ),
    f(
      r.pass ? `Xanh sau ${ms(r.took)}.` : `Đỏ: tới lúc kiểm (${ms(r.took)}) chữ chưa hiện. Code không sai, test chờ sai.`,
      [r.pass ? t('Test: XANH', 'ok') : t('Test: ĐỎ', 'bad')],
      ['test'],
      { tone: r.pass ? 'court' : 'red' },
    ),
  ];
}

const MODES: Record<Mode, (o: Opts) => Frame[]> = { build, load, offline, react, data, a11y, test: test_ };
export const frames = (o: Opts): Frame[] => MODES[o.mode](o);

export type Page = Opts & { pos: number };
export const frameOf = (s: Page) => {
  const all = frames(s);
  return all[Math.min(s.pos, all.length - 1)];
};
export const step = (s: Page): Page => ({ ...s, pos: Math.min(s.pos + 1, frames(s).length - 1) });
export const settled = (s: Page) => s.pos >= frames(s).length - 1;
