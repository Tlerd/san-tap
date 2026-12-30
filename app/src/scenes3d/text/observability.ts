import type { SceneText } from '../content.ts';

export const text: SceneText = {
  id: 'observability',
  title: 'Nhìn vào hệ thống đang chạy',
  hint: 'Theo một lượt đặt sân để lại log, metric, trace, rồi xem khi nào chuông kêu.',
  steps: [
    { title: 'Hệ thống đang chạy', text: 'Bạn không nhìn được vào bên trong một request. Bạn chỉ thấy những gì nó **để lại**: log, số đo, trace.' },
    { title: 'Một lượt đặt, ba tín hiệu', text: 'API, thanh toán và database gửi dữ liệu đo tới **Collector**, rồi Collector chia vào ba kho: log, metric, trace.', path: ['client', 'api', 'collector', 'traces'], set: { mode: 'trace' } },
    { title: 'Trace chỉ chỗ mất thời gian', text: 'Lượt này mất hơn 3 giây (số ví dụ), phần lớn là **chờ kết nối** trong pool. Query không chậm.', focus: ['traces', 'db'], set: { mode: 'trace', slow: 'pool', propagate: true, errPct: 0.05 } },
    { title: 'Mã đi theo request', text: 'Header `traceparent` mang trace id sang thanh toán. Không chuyền nó thì trace đứt ở đó.', focus: ['api', 'pay'], path: ['api', 'pay'], set: { mode: 'trace', slow: 'pay', propagate: false } },
    { title: 'Chuông kêu theo burn rate', text: 'Với SLO 99,9%, lỗi 1,5% là burn rate 15: budget cháy nhanh, gọi người trực. CPU cao chỉ là manh mối.', focus: ['metrics', 'alarm'], path: ['metrics', 'alarm'], set: { mode: 'trace', slow: 'none', propagate: true, errPct: 1.5 } },
    { title: 'Log phải khó sửa', text: 'Log còn nằm trên máy app thì kẻ vào được máy xóa được. Đẩy ra ngoài và nối bằng **chuỗi băm**.', focus: ['logs', 'api'], set: { mode: 'log', log: { ship: false, chain: true, tamper: 'none' } } },
    { title: 'Sự cố: chặn lan trước', text: 'Key lộ đang được dùng. Chụp bằng chứng, khóa key, rồi mới tìm gốc.', focus: ['client', 'alarm'], set: { mode: 'incident' } },
  ],
  parts: [
    { id: 'client', label: 'Khách', name: 'Người gửi request', does: 'Gửi lượt đặt sân, hoặc trong bài sự cố là một địa chỉ lạ cầm key bị lộ.', fact: 'Khách cảm thấy triệu chứng: chậm và lỗi.' },
    { id: 'api', label: 'API', name: 'API đặt sân', does: 'Mở span, ghi log có request_id và gọi các dịch vụ sau.', fact: 'RED cho dịch vụ: Rate, Errors, Duration.' },
    { id: 'pay', label: 'Thanh toán', name: 'Dịch vụ thanh toán', does: 'Nhận traceparent để nối span của mình vào đúng trace.', fact: 'Trace id hoặc parent id toàn số 0 là không hợp lệ.' },
    { id: 'db', label: 'Database', name: 'Database và pool', does: 'Sáu ô trước đĩa là pool kết nối. Hết ô thì request phải chờ.', fact: 'USE cho tài nguyên: Utilization, Saturation, Errors.' },
    { id: 'collector', label: 'Collector', name: 'OpenTelemetry Collector', does: 'Nhận dữ liệu đo, lọc, gộp rồi chuyển tới kho bạn chọn.', fact: 'Đổi kho lưu thì không phải sửa code.' },
    { id: 'logs', label: 'Log', name: 'Kho log', does: 'Mỗi dòng ghi một sự kiện: ai, làm gì, lúc nào, kết quả ra sao.', fact: 'Không ghi mật khẩu, token hay OTP vào log.' },
    { id: 'metrics', label: 'Metric', name: 'Kho metric', does: 'Giữ con số cộng dồn theo thời gian, rẻ để giữ lâu.', fact: 'Mỗi tổ hợp giá trị nhãn là một chuỗi riêng.' },
    { id: 'traces', label: 'Trace', name: 'Kho trace', does: 'Vẽ hành trình của một request: mỗi thanh là một span.', fact: 'Thanh dài nhất cho biết nên nhìn vào đâu.' },
    { id: 'alarm', label: 'Cảnh báo', name: 'Cảnh báo và người trực', does: 'Gọi người khi error budget cháy nhanh, kèm runbook.', fact: 'Burn rate 14,4 trong 1 giờ là mất 2% budget của 30 ngày.' },
  ],
};
