import type { SceneText } from '../content.ts';

export const text: SceneText = {
  id: 'traffic-guard',
  title: 'Cổng chặn tải',
  hint: 'Request đi qua cổng, hàng chờ và worker tới cổng thanh toán. Chọn một chuyện rồi bấm Chạy.',
  steps: [
    { title: 'Token bucket', text: 'Mỗi request lấy một token trong thùng. Thùng nạp đều và có sức chứa, nên cho dồn một đợt ngắn mà vẫn giữ trung bình.', focus: ['limiter'], set: { mode: 'bucket', rate: 4 } },
    { title: 'Hàng chờ phải có chặn', text: 'Bốn worker làm được 4 việc mỗi giây. Vào nhiều hơn thì hàng dài mãi, khách bỏ đi trước khi tới lượt.', focus: ['queue', 'workers'], set: { mode: 'overload', rate: 6, limit: true } },
    { title: 'Phòng chờ', text: 'Đỉnh đã biết trước thì cho vào từng người, vừa với số chỗ làm được. Người còn lại chờ ngoài.', focus: ['queue', 'server'], set: { mode: 'room', rate: 2 } },
    { title: 'Chậm nguy hơn lỗi', text: 'Lời gọi chậm giữ worker. Đủ bốn worker treo thì trang xem lịch không liên quan cũng đứng.', focus: ['workers', 'partner'], set: { mode: 'breaker', partner: 'slow', breaker: false, timeout: false } },
    { title: 'Cầu dao', text: 'Lỗi nhiều thì cầu dao mở: trả lời ngay, không gọi nữa. Một lúc sau hé ra thử một lời.', focus: ['breaker'], set: { mode: 'breaker', partner: 'slow', breaker: true, timeout: true } },
    { title: 'Gửi lại cho đúng', text: 'Gửi lại ngay là đánh tiếp vào server đang ngã. Chờ lâu dần (backoff) và lệch nhau (jitter) cho nó kịp dậy.', focus: ['client', 'partner'], set: { mode: 'retry', policy: 'backoff' } },
  ],
  parts: [
    { id: 'client', name: 'Client', label: 'Client', does: 'App và script gửi request tới.', fact: 'Đếm giới hạn phải bắt đầu từ việc định nghĩa một client là ai.' },
    { id: 'limiter', name: 'Token bucket', label: 'Thùng token', does: 'Quyết định request được qua hay bị trả 429.', fact: 'Bộ đếm phải ở chỗ mọi instance dùng chung và đổi trong một thao tác.' },
    { id: 'queue', name: 'Hàng chờ', label: 'Hàng chờ', does: 'Giữ việc chưa tới lượt.', fact: 'Hàng đợi hấp thụ đợt dồn ngắn, không làm tăng sức làm.' },
    { id: 'workers', name: 'Worker', label: 'Worker', does: 'Mỗi chỗ làm một việc tại một lúc.', fact: 'Số đang dở bằng tốc độ đến nhân thời gian ở lại.' },
    { id: 'server', name: 'Server', label: 'Server', does: 'Chạy app và các worker.', fact: 'Gần 100% công suất thì thời gian chờ tăng vọt.' },
    { id: 'breaker', name: 'Circuit breaker (cầu dao)', label: 'Cầu dao', does: 'Nhớ các lần gọi gần đây, hỏng nhiều thì ngừng gọi một lúc.', fact: 'Lỗi 4xx như thẻ sai là câu trả lời đúng, không tính vào cầu dao.' },
    { id: 'partner', name: 'Cổng thanh toán', label: 'Cổng ngoài', does: 'Dịch vụ của đối tác, bạn không điều khiển được.', fact: 'Timeout nghĩa là chưa biết, không phải thất bại.' },
  ],
};
