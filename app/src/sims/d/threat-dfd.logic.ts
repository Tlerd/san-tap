export type Letter = 'S' | 'T' | 'R' | 'I' | 'D' | 'E';
export const STRIDE: Record<Letter, { name: string; question: string }> = {
  S: { name: 'Spoofing (giả danh)', question: 'Ai đó có thể giả làm người khác không?' },
  T: { name: 'Tampering (sửa dữ liệu)', question: 'Dữ liệu có bị sửa mà không ai biết không?' },
  R: { name: 'Repudiation (chối bỏ)', question: 'Ai đó làm rồi chối, ta có bằng chứng không?' },
  I: { name: 'Information disclosure (lộ tin)', question: 'Người không được phép có đọc được không?' },
  D: { name: 'Denial of service (làm tê liệt)', question: 'Có làm cho người khác không dùng được không?' },
  E: { name: 'Elevation of privilege (leo quyền)', question: 'Có làm được việc vượt quyền của mình không?' },
};

export const ELEMENTS = [
  { id: 'browser', name: 'Trình duyệt', type: 'bên ngoài' },
  { id: 'api', name: 'API đặt sân', type: 'tiến trình' },
  { id: 'db', name: 'Database', type: 'kho dữ liệu' },
  { id: 'store', name: 'Kho file', type: 'kho dữ liệu' },
  { id: 'pay', name: 'Cổng thanh toán', type: 'bên ngoài' },
  { id: 'f-web', name: 'Luồng trình duyệt và API', type: 'luồng dữ liệu' },
  { id: 'f-db', name: 'Luồng API và database', type: 'luồng dữ liệu' },
  { id: 'f-store', name: 'Luồng API và kho file', type: 'luồng dữ liệu' },
  { id: 'f-pay', name: 'Luồng API và cổng thanh toán', type: 'luồng dữ liệu' },
] as const;

export const CONTROLS = [
  { id: 'tls', label: 'TLS trên mọi luồng' },
  { id: 'login', label: 'Đăng nhập chắc (MFA cho chủ sân)' },
  { id: 'authz', label: 'Kiểm quyền từng đối tượng' },
  { id: 'sign', label: 'Kiểm chữ ký webhook' },
  { id: 'audit', label: 'Audit log chỉ ghi thêm' },
  { id: 'limit', label: 'Rate limit và giới hạn cỡ' },
  { id: 'input', label: 'Kiểm đầu vào, query có tham số' },
  { id: 'crypt', label: 'Mã hóa dữ liệu lưu và backup' },
  { id: 'files', label: 'File riêng tư, link có hạn' },
  { id: 'least', label: 'Tài khoản database quyền tối thiểu' },
] as const;
export type ControlId = (typeof CONTROLS)[number]['id'];
export type On = Partial<Record<ControlId, boolean>>;

/** likelihood and impact are 1..3 on an example scale. A control removes points from one of them. */
export type Threat = { element: string; letter: Letter; text: string; likelihood: number; impact: number; controls: { id: ControlId; l?: number; i?: number }[] };
const t = (element: string, letter: Letter, likelihood: number, impact: number, text: string, ...controls: Threat['controls']): Threat => ({ element, letter, text, likelihood, impact, controls });

export const THREATS: Threat[] = [
  t('browser', 'S', 3, 3, 'Kẻ gian dùng mật khẩu lộ ở nơi khác để vào tài khoản chủ sân.', { id: 'login', l: 2 }),
  t('browser', 'R', 2, 2, 'Khách nói mình không hề bấm hủy đơn.', { id: 'audit', i: 1 }),
  t('api', 'S', 2, 3, 'Request mang token giả hoặc token cũ được coi là người thật.', { id: 'login', l: 1 }),
  t('api', 'T', 2, 3, 'Đầu vào lạ làm câu query đổi nghĩa.', { id: 'input', l: 2 }),
  t('api', 'R', 2, 2, 'Nhân viên hoàn tiền rồi chối, không ai tra được.', { id: 'audit', i: 1 }),
  t('api', 'I', 2, 2, 'Lỗi trả ra chi tiết bên trong, hoặc trả thừa trường dữ liệu.', { id: 'input', l: 1 }),
  t('api', 'D', 3, 2, 'Một máy gửi dồn request, khách thật không đặt được sân.', { id: 'limit', l: 2 }),
  t('api', 'E', 3, 3, 'Đổi mã đơn trên URL để xem và hủy đơn của người khác.', { id: 'authz', l: 2 }),
  t('db', 'T', 1, 3, 'Ai đó có tài khoản rộng sửa thẳng giá và trạng thái đơn.', { id: 'least', i: 1 }, { id: 'audit', i: 1 }),
  t('db', 'R', 2, 2, 'Sửa trực tiếp trong database không để lại dấu vết.', { id: 'audit', l: 1 }),
  t('db', 'I', 2, 3, 'Bản backup bị lấy mất, lộ số điện thoại khách.', { id: 'crypt', i: 2 }),
  t('db', 'D', 2, 3, 'Lệnh xóa nhầm quyền rộng làm mất bảng đơn.', { id: 'least', l: 1 }),
  t('store', 'T', 2, 2, 'File ảnh sân bị ghi đè bằng nội dung khác.', { id: 'files', l: 1 }),
  t('store', 'I', 3, 3, 'Đoán được tên file là xem được ảnh giấy tờ của chủ sân.', { id: 'files', l: 2 }),
  t('store', 'D', 2, 2, 'Tải lên file rất lớn làm đầy kho.', { id: 'limit', l: 1 }),
  t('pay', 'S', 3, 3, 'Ai đó gọi webhook giả báo "đã trả tiền".', { id: 'sign', l: 2 }),
  t('pay', 'R', 2, 2, 'Đối tác nói chưa từng gửi thông báo thanh toán.', { id: 'audit', i: 1 }, { id: 'sign', l: 1 }),
  t('f-web', 'T', 2, 3, 'Trên wifi quán, request đặt sân bị sửa giữa đường.', { id: 'tls', l: 1, i: 1 }),
  t('f-web', 'I', 2, 3, 'Người cùng mạng đọc được cookie đăng nhập.', { id: 'tls', l: 1, i: 1 }),
  t('f-web', 'D', 3, 2, 'Kết nối gửi nhỏ giọt giữ hết kết nối của server.', { id: 'limit', l: 2 }),
  t('f-db', 'T', 1, 3, 'Chuỗi ghép vào query đi thẳng xuống database.', { id: 'input', i: 2 }, { id: 'least', i: 1 }),
  t('f-db', 'I', 1, 3, 'Đọc được dữ liệu trên mạng nội bộ.', { id: 'tls', i: 2 }),
  t('f-db', 'D', 2, 3, 'Query không giới hạn giữ hết connection trong pool.', { id: 'limit', l: 1 }),
  t('f-store', 'T', 1, 2, 'Nội dung file bị đổi khi đang truyền.', { id: 'tls', i: 1 }),
  t('f-store', 'I', 2, 3, 'Link tải file sống mãi và bị chuyển tiếp cho người lạ.', { id: 'files', l: 1, i: 1 }),
  t('f-store', 'D', 2, 2, 'Kho file chậm làm mọi request của API chờ theo.', { id: 'limit', i: 1 }),
  t('f-pay', 'T', 2, 3, 'Số tiền trong thông báo bị sửa.', { id: 'sign', l: 1, i: 1 }),
  t('f-pay', 'I', 2, 2, 'Khóa gọi đối tác lộ qua kết nối không mã hóa hoặc log.', { id: 'tls', l: 1 }),
  t('f-pay', 'D', 2, 3, 'Đối tác bị chậm hoặc sập thì không ai thanh toán được.', { id: 'limit', i: 1 }),
];

export const threatsFor = (element: string) => THREATS.filter((x) => x.element === element);

export function residual(x: Threat, on: On) {
  let l = x.likelihood;
  let i = x.impact;
  for (const k of x.controls)
    if (on[k.id]) {
      l -= k.l ?? 0;
      i -= k.i ?? 0;
    }
  l = Math.max(1, l);
  i = Math.max(1, i);
  return { likelihood: l, impact: i, score: l * i };
}

export const level = (score: number) => (score >= 6 ? 'cao' : score >= 3 ? 'vừa' : 'thấp');

export function total(on: On) {
  const scores = THREATS.map((x) => residual(x, on).score);
  return { sum: scores.reduce((a, b) => a + b, 0), high: scores.filter((s) => s >= 6).length, count: scores.length };
}
