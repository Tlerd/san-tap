/** Một request đi qua các phần của app, từng chặng một, theo từng cách chia lớp. */
export type Station = 'client' | 'router' | 'middleware' | 'controller' | 'service' | 'model' | 'database' | 'view';
export type Mode = 'mvc' | 'http' | 'layers' | 'test' | 'api';
export type State = { mode: Mode; pick: number; level: number; i: number };
export type Screen = 'idle' | 'loading' | 'data' | 'empty' | 'error';
export type Hop = { at: Station; text: string; tone?: 'court' | 'red' | 'mark'; screen?: Screen; code?: number };

export const MODES: { value: Mode; label: string }[] = [
  { value: 'mvc', label: 'MVC' },
  { value: 'http', label: 'HTTP server' },
  { value: 'layers', label: 'Ba tầng' },
  { value: 'test', label: 'Tầng test' },
  { value: 'api', label: 'Màn hình gọi API' },
];

export const CASES: Record<Mode, string[]> = {
  mvc: ['Giờ trống', 'Giờ đã có người', 'Ngoài giờ mở cửa'],
  http: ['Hợp lệ', 'Chưa đăng nhập', 'JSON sai', 'Sai đường dẫn', 'Trùng giờ'],
  layers: ['Đơn có thật', 'Đơn không có', 'Database mất kết nối'],
  test: ['Lỗi luật giá', 'Lỗi câu SQL', 'Nối dây sai route'],
  api: ['Có giờ trống', 'Hết giờ', 'Server lỗi 500', 'Mất mạng'],
};
export const LEVELS = ['Unit', 'Tích hợp', 'End-to-end'];

export const initial = (p: Record<string, unknown> = {}): State => {
  const mode = MODES.some((m) => m.value === p.mode) ? (p.mode as Mode) : 'mvc';
  const pick = typeof p.pick === 'number' && CASES[mode][p.pick] ? p.pick : 0;
  return { mode, pick, level: 0, i: 0 };
};

/** Trạm nào có mặt, và tên của nó trong từng cách chia. */
export function stations(s: Pick<State, 'mode' | 'level'>): Partial<Record<Station, string>> {
  if (s.mode === 'mvc') return { client: 'Trình duyệt', router: 'Router', controller: 'Controller', model: 'Model', database: 'Database', view: 'View' };
  if (s.mode === 'http') return { client: 'Client', router: 'ServeMux', middleware: 'Middleware', controller: 'Handler', model: 'Kho đặt sân' };
  if (s.mode === 'layers') return { client: 'Client', router: 'Router', controller: 'Controller', service: 'Service', model: 'Repository', database: 'Database' };
  if (s.mode === 'api') return { client: 'Điện thoại', router: 'Router', controller: 'Handler', model: 'Repository', database: 'Database' };
  if (s.level === 0) return { client: 'Test', service: 'Service thật', model: 'Repo giả' };
  if (s.level === 1) return { client: 'Test', model: 'Repository thật', database: 'Database thật' };
  return { client: 'Test', router: 'Router', controller: 'Controller', service: 'Service', model: 'Repository', database: 'Database' };
}

function testHops(level: number, bug: number): Hop[] {
  // Unit chỉ chạy service, tích hợp chỉ chạy repository và database, end-to-end chạy cả đường.
  const catches = [[true, false, false], [false, true, false], [true, true, true]][level][bug];
  const end: Hop = catches
    ? { at: 'client', text: `Test đỏ: tầng ${LEVELS[level]} bắt được ${['lỗi luật giá', 'câu SQL sai', 'route nối sai'][bug]}.`, tone: 'red' }
    : { at: 'client', text: `Test vẫn xanh dù có lỗi: phần hỏng ${['(luật giá trong service) đã bị bỏ qua', '(câu SQL) đã bị thay bằng repo giả hoặc không chạy', '(route) không chạy trong test này'][bug]}.`, tone: 'mark' };
  if (level === 2 && bug === 2) end.text = 'Test đỏ: chỉ end-to-end đi qua router, nên bắt được route nối sai.';
  if (level === 0) return [{ at: 'client', text: 'Test gọi thẳng service. Không có HTTP, không có database.' }, { at: 'service', text: 'Service chạy luật thật.' }, { at: 'model', text: 'Repo giả trả dữ liệu soạn sẵn trong bộ nhớ.' }, end];
  if (level === 1) return [{ at: 'client', text: 'Test gọi repository.' }, { at: 'model', text: 'Repository chạy câu SQL thật.' }, { at: 'database', text: 'Database thật kiểm ràng buộc và trả dòng.' }, end];
  return [
    { at: 'client', text: 'Test gửi request như người dùng.' },
    { at: 'router', text: 'Router chọn controller.' },
    { at: 'controller', text: 'Controller đọc request.' },
    { at: 'service', text: 'Service chạy luật.' },
    { at: 'model', text: 'Repository chạy SQL.' },
    { at: 'database', text: 'Database thật trả lời.' },
    end,
  ];
}

export function hops(s: Pick<State, 'mode' | 'pick' | 'level'>): Hop[] {
  const c = s.pick;
  if (s.mode === 'test') return testHops(s.level, c);
  if (s.mode === 'mvc') {
    const head: Hop[] = [
      { at: 'client', text: 'Khách bấm "Đặt sân". Trình duyệt gửi POST /bookings.' },
      { at: 'router', text: 'Router nhìn method và đường dẫn, chọn controller.' },
      { at: 'controller', text: 'Controller đọc form rồi gọi Model. Nó không tự tính giá.' },
    ];
    if (c === 2)
      return [...head,
        { at: 'model', text: 'Model thấy giờ ngoài giờ mở cửa, từ chối ngay. Chưa đụng tới database.', tone: 'red' },
        { at: 'controller', text: 'Controller xem loại lỗi và chọn mã 400.' },
        { at: 'view', text: 'View dựng trang báo lỗi.' },
        { at: 'client', text: '400: khách sửa giờ rồi gửi lại.', tone: 'red', code: 400 }];
    return [...head,
      { at: 'model', text: 'Model kiểm luật giờ và tính giá.' },
      { at: 'database', text: c ? 'Database báo khung giờ này đã có người đặt.' : 'Database lưu đơn mới.', tone: c ? 'red' : 'court' },
      { at: 'model', text: c ? 'Model trả lỗi "trùng giờ".' : 'Model trả đơn đã lưu.' },
      { at: 'controller', text: `Controller chọn mã ${c ? 409 : 201} và View cần dựng.` },
      { at: 'view', text: 'View đổi kết quả thành HTML. Nó không biết gì về SQL.' },
      { at: 'client', text: c ? '409: khách chọn giờ khác.' : '201: khách thấy trang xác nhận.', tone: c ? 'red' : 'court', code: c ? 409 : 201 }];
  }
  if (s.mode === 'http') {
    const req: Hop = { at: 'client', text: c === 3 ? 'Client gửi POST /bokings (gõ nhầm).' : 'Client gửi POST /bookings kèm JSON.' };
    const mux: Hop = { at: 'router', text: 'ServeMux so method và đường dẫn.' };
    const out = (code: number, text: string): Hop => ({ at: 'client', text, tone: code < 300 ? 'court' : 'red', code });
    if (c === 3) return [req, { ...mux, text: 'ServeMux không có đường dẫn này. Handler không chạy.', tone: 'red' }, out(404, '404: không có thứ đó.')];
    if (c === 1) return [req, mux, { at: 'middleware', text: 'Middleware không thấy đăng nhập: trả lời và dừng ở đây.', tone: 'red' }, out(401, '401: chưa biết bạn là ai. Đăng nhập rồi gửi lại.')];
    const pass: Hop = { at: 'middleware', text: 'Middleware ghi log, kiểm đăng nhập rồi cho đi tiếp.' };
    if (c === 2) return [req, mux, pass, { at: 'controller', text: 'Handler đọc JSON và thấy hỏng. Trả lỗi rồi return.', tone: 'red' }, out(400, '400: request viết sai, sửa rồi mới gửi lại.')];
    return [req, mux, pass,
      { at: 'controller', text: 'Handler đọc JSON, kiểm dữ liệu.' },
      { at: 'model', text: c ? 'Kho báo khung giờ đã có người.' : 'Kho lưu đơn.', tone: c ? 'red' : 'court' },
      { at: 'controller', text: `Handler đổi kết quả thành status ${c ? 409 : 201}.` },
      out(c ? 409 : 201, c ? '409: đụng với dữ liệu hiện tại, chọn giờ khác.' : '201: đã tạo đơn mới.')];
  }
  if (s.mode === 'layers') {
    const code = [200, 404, 500][c];
    return [
      { at: 'client', text: 'Client hỏi GET /bookings/41.' },
      { at: 'router', text: 'Router chuyển tới controller.' },
      { at: 'controller', text: 'Controller lấy mã đơn, gọi service.' },
      { at: 'service', text: 'Service xin đơn từ repository. Nó không biết SQL.' },
      { at: 'model', text: 'Repository chạy câu SELECT.' },
      { at: 'database', text: ['Database trả một dòng.', 'Database không có dòng nào.', 'Không nối được tới database.'][c], tone: c ? 'red' : 'court' },
      { at: 'model', text: ['Repository đổi dòng thành đơn.', 'Chỉ sql.ErrNoRows mới đổi thành ErrNotFound.', 'Repository trả nguyên lỗi, không giả vờ là "không tìm thấy".'][c] },
      { at: 'service', text: 'Service nhận kết quả hoặc lỗi và chuyển lên.' },
      { at: 'controller', text: `Controller dịch thành status ${code}.` },
      { at: 'client', text: ['200: khách thấy đơn.', '404: không có đơn đó.', '500: server hỏng, mời thử lại. Đơn vẫn còn.'][c], tone: c ? 'red' : 'court', code },
    ];
  }
  const start: Hop = { at: 'client', text: 'Màn hình chuyển sang "đang tải" rồi gọi API.', screen: 'loading' };
  if (c === 3) return [start, { at: 'router', text: 'Mất mạng: request không tới được server. fetch báo lỗi.', tone: 'red', screen: 'loading' }, { at: 'client', text: 'Trạng thái "lỗi": hiện câu báo và nút Thử lại.', tone: 'red', screen: 'error' }];
  return [start,
    { at: 'router', text: 'Router nhận GET /slots.', screen: 'loading' },
    { at: 'controller', text: 'Handler hỏi repository.', screen: 'loading' },
    { at: 'model', text: 'Repository đọc giờ trống.', screen: 'loading' },
    { at: 'database', text: ['Có 3 giờ trống.', 'Không còn giờ nào.', 'Câu đọc bị lỗi.'][c], tone: c === 2 ? 'red' : undefined, screen: 'loading' },
    { at: 'controller', text: c === 2 ? 'Server trả 500. fetch vẫn coi là xong, app phải tự kiểm response.ok.' : 'Server trả 200 kèm JSON.', screen: 'loading', tone: c === 2 ? 'red' : undefined },
    { at: 'client', text: ['Trạng thái "có dữ liệu": hiện danh sách giờ.', 'Trạng thái "rỗng": "Hết giờ trống ngày này", mời chọn ngày khác.', 'Trạng thái "lỗi": nút Thử lại. Đừng hiện "hết giờ".'][c], tone: c === 2 ? 'red' : 'court', screen: (['data', 'empty', 'error'] as const)[c], code: c === 2 ? 500 : 200 },
  ];
}

export const step = (s: State): State => ({ ...s, i: Math.min(s.i + 1, hops(s).length - 1) });
export const settled = (s: State) => s.i >= hops(s).length - 1;
