import type { SceneText } from '../content.ts';

export const text: SceneText = {
  id: 'mvcc-rows',
  title: 'Phiên bản dòng và hai giao dịch',
  hint: 'Hai giao dịch chạy xen kẽ. Xem ai thấy bản nào, ai phải chờ, ai bị huỷ.',
  steps: [
    { title: 'Hai phiên cùng làm việc', text: 'Bên trái và bên phải là hai giao dịch. Ở giữa là các `phiên bản` của dòng dữ liệu trong PostgreSQL.' },
    { title: 'Ghi là thêm bản mới', text: '`UPDATE` không ghi đè. Nó thêm bản mới và ghi `xmax` lên bản cũ. Người khác chưa thấy bản chưa commit.', focus: ['versions'], set: { scenario: 'lost', level: 'rc', lock: false, pos: 3 } },
    { title: 'Mất cập nhật', text: 'Cả hai đọc 5 rồi cùng ghi 4. Ở Read Committed không ai báo lỗi.', focus: ['versions'], set: { scenario: 'lost', level: 'rc', lock: false, pos: 6 } },
    { title: 'Khoá để xếp hàng', text: '`FOR UPDATE` giữ khoá dòng tới khi commit. Người thứ hai phải chờ rồi mới đọc.', focus: ['lock', 'txb'], set: { scenario: 'lost', level: 'rc', lock: true, pos: 2 } },
    { title: 'Write skew', text: 'Hai người ghi hai dòng khác nhau nên khoá ghi không chạm nhau. Repeatable Read vẫn để lọt. Đổi sang Serializable để so.', focus: ['versions'], set: { scenario: 'skew', level: 'rr', lock: false, pos: 6 } },
    { title: 'Lệnh ALTER chặn cả hàng', text: '`ALTER TABLE` chờ khoá sau một báo cáo dài. Mọi `SELECT` đến sau phải xếp sau nó.', focus: ['queue', 'lock'], set: { scenario: 'alter', level: 'rc', lock: false, pos: 4 } },
  ],
  parts: [
    { id: 'txa', label: 'Giao dịch A', name: 'Giao dịch thứ nhất', does: 'Một phiên làm việc: đọc, ghi, rồi COMMIT hoặc ROLLBACK.', fact: 'Mức cô lập mặc định của PostgreSQL là Read Committed.' },
    { id: 'txb', label: 'Giao dịch B', name: 'Giao dịch thứ hai', does: 'Chạy cùng lúc với giao dịch kia và có thể phải chờ hoặc bị huỷ.', fact: 'Lỗi mã 40001 nghĩa là hãy chạy lại cả giao dịch từ đầu.' },
    { id: 'versions', label: 'Phiên bản', name: 'Các phiên bản của dòng', does: 'Mỗi bản ghi ai tạo ra nó (`xmin`) và ai thay nó (`xmax`).', fact: 'Người đọc thường không chặn người ghi, và ngược lại.' },
    { id: 'lock', label: 'Khoá', name: 'Khoá dòng hoặc bảng', does: 'Ai muốn ghi hoặc khoá cùng thứ đó phải chờ người đang giữ.', fact: 'Khoá được nhả khi giao dịch kết thúc.' },
    { id: 'queue', label: 'Hàng chờ', name: 'Hàng câu lệnh chờ khoá', does: 'Câu đến sau xung đột với yêu cầu đang đứng trước nên cũng phải đợi.', fact: 'Đặt `lock_timeout` ngắn để migration bỏ cuộc sớm.' },
    { id: 'vacuum', label: 'VACUUM', name: 'Dọn bản cũ', does: 'Lấy lại chỗ của những bản không còn giao dịch nào thấy được.', fact: 'Một giao dịch mở quá lâu làm VACUUM không dọn được.' },
  ],
};
