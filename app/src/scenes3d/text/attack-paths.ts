import type { SceneText } from '../content.ts';

export const text: SceneText = {
  id: 'attack-paths',
  title: 'Đường đi của đầu vào độc hại và các lớp chặn',
  hint: 'Theo dữ liệu độc đi qua trình duyệt, cổng CORS/CSRF, API và bộ thông dịch. Bật từng lớp chắn để xem nó dừng ở đâu.',
  steps: [
    {
      title: 'Bốn chốt chặn trên đường dữ liệu',
      text: 'Đầu vào từ `nguồn độc hại` đi qua `trình duyệt`, `cổng CORS & CSRF`, `API` và `bộ thông dịch` trước khi chạm `dữ liệu sân`.',
      focus: ['attacker', 'browser', 'gateway', 'api', 'interpreter', 'victim'],
    },
    {
      title: 'Injection: dữ liệu biến thành lệnh',
      text: 'Chuỗi `../13/thang-12.csv` đi qua cổng mạng hợp lệ tới `hệ thống file`. Khi nối chuỗi thẳng, `filepath.Join` mở nhầm file của chủ sân khác.',
      focus: ['attacker', 'api', 'interpreter', 'victim'],
      set: { mode: 'injection', vector: 'path', separate: false, allowlist: false, pos: 4 },
    },
    {
      title: 'Tách dữ liệu khỏi lệnh',
      text: 'Bật `os.OpenInRoot`, tham số `?` cho SQL hoặc `exec.Command` không qua shell. Bộ thông dịch luôn đọc dữ liệu đúng là dữ liệu.',
      focus: ['api', 'interpreter'],
      set: { mode: 'injection', vector: 'path', separate: true, allowlist: false, pos: 3 },
    },
    {
      title: 'XSS và lớp dự phòng CSP',
      text: 'Đánh giá chứa `onerror` đi vào `innerHTML` sẽ chạy dưới phiên chủ sân. Mã hóa đầu ra là lớp chính, còn `CSP` chặn script nội tuyến khi viết sót.',
      focus: ['attacker', 'browser', 'victim'],
      set: { mode: 'xss', sink: 'innerHTML', encode: false, csp: true, pos: 2 },
    },
    {
      title: 'CORS báo đỏ nhưng đơn vẫn bị hủy',
      text: 'Trang lạ gửi `POST` dạng form kèm cookie `SameSite=None`. Request đơn giản bỏ qua preflight và hủy đơn xong trước khi CORS chặn đọc trả lời.',
      focus: ['browser', 'gateway', 'api', 'victim'],
      set: { mode: 'csrf', reqKind: 'form-post', samesite: 'none', csrfGuard: false, pos: 4 },
    },
    {
      title: 'Chặn CSRF tại cổng nguồn gốc',
      text: 'Dùng `SameSite=Lax`, gửi JSON kích hoạt `OPTIONS` preflight, hoặc kiểm `Sec-Fetch-Site` cùng token CSRF để chặn từ ngoài cổng.',
      focus: ['browser', 'gateway'],
      set: { mode: 'csrf', reqKind: 'form-post', samesite: 'none', csrfGuard: true, pos: 3 },
    },
    {
      title: 'Chặn sửa trường thừa bằng DTO chặt',
      text: 'Khách gửi thêm `priceVnd: 1000` vào `PATCH`. DTO chỉ liệt kê trường được sửa kèm `DisallowUnknownFields` chặn ngay ở `API`.',
      focus: ['gateway', 'api'],
      set: { mode: 'api', flaw: 'mass-assign', dtoStrict: true, pos: 3 },
    },
  ],
  parts: [
    {
      id: 'attacker',
      label: 'Nguồn độc hại',
      name: 'Kẻ gian hoặc trang web lạ',
      does: 'Gửi chuỗi có `../`, nháy SQL, thẻ HTML có `onerror`, form POST ẩn danh hoặc trường JSON thừa.',
      fact: 'Mọi request trông hợp lệ ở lớp HTTP vẫn có thể chứa dữ liệu phá hỏng lớp phía sau.',
    },
    {
      id: 'browser',
      label: 'Trình duyệt nạn nhân',
      name: 'Trình duyệt của chủ sân và kho cookie',
      does: 'Hiển thị DOM, tự đính cookie theo luật SameSite và thi hành chính sách CSP.',
      fact: 'Cookie HttpOnly ngăn script đọc chuỗi cookie, nhưng không ngăn script gửi request dưới phiên đó.',
    },
    {
      id: 'gateway',
      label: 'Cổng CORS & CSRF',
      name: 'Cổng kiểm nguồn gốc (CORS / CSRF)',
      does: 'Trả lời OPTIONS preflight theo danh sách origin và kiểm Sec-Fetch-Site hoặc token CSRF cho request ghi.',
      fact: 'CORS chỉ là luật trình duyệt tự giữ, không thay thế việc kiểm quyền ở server.',
    },
    {
      id: 'api',
      label: 'API & Bộ lọc DTO',
      name: 'Handler API và lớp kiểm đầu vào',
      does: 'Giải mã vào DTO liệt kê sẵn trường, bật DisallowUnknownFields, kiểm chủ sở hữu và đặt trần cỡ.',
      fact: 'OWASP API Top 10 xếp lỗi phân quyền mức đối tượng (BOLA) và mức thuộc tính vào nhóm hàng đầu.',
    },
    {
      id: 'interpreter',
      label: 'Database & File',
      name: 'Bộ thông dịch (Database SQL và Hệ thống file)',
      does: 'Thực thi câu lệnh SQL hoặc mở file trên đĩa. Cần nhận dữ liệu tách riêng khỏi cấu trúc lệnh.',
      fact: 'Từ Go 1.24, os.OpenInRoot chặn cả ../ lẫn symlink trỏ ra ngoài thư mục gốc.',
    },
    {
      id: 'victim',
      label: 'Dữ liệu & Phiên sân',
      name: 'Đơn đặt sân và phiên quản trị',
      does: 'Tài sản cuối cùng cần bảo vệ: giá tiền, trạng thái đơn, báo cáo doanh thu và phiên chủ sân.',
      fact: 'Phòng thủ nhiều lớp đảm bảo một lớp hở chưa đồng nghĩa với mất hết dữ liệu.',
    },
  ],
};
