import type { SceneText } from '../content.ts';

export const text: SceneText = {
  id: 'replication-log',
  title: 'Nhật ký chép đi nhiều máy',
  hint: 'Primary ghi WAL, replica chép theo sau. Cho nó trễ, chết, lệch giờ hoặc bị hai nơi cùng ghi.',
  steps: [
    { title: 'Nhiều máy, một câu chuyện', text: 'Dữ liệu nằm trên nhiều máy, và tin giữa chúng luôn tới **sau** một lúc. Mọi chuyện ở đây bắt đầu từ khoảng trễ đó.' },
    { title: 'Ghi vào nhật ký trước', text: 'Primary ghi mỗi thay đổi vào **WAL**, mỗi mục có số LSN tăng dần, rồi gửi sang hai replica.', focus: ['primary', 'wal'], path: ['app', 'primary', 'replica-a'], set: { mode: 'lag' } },
    { title: 'Replica đi sau', text: 'replica-a đang chậm. Đọc ngay sau khi ghi có thể không thấy đơn của chính mình.', focus: ['replica-a', 'replica-b'], set: { mode: 'lag' } },
    { title: 'Primary chết', text: 'Chọn máy đã **nhận** xa nhất, và chặn máy cũ trước. Phần chưa gửi kịp là mất.', focus: ['primary'], set: { mode: 'failover' } },
    { title: 'Đồng hồ không xếp được thứ tự', text: 'Đồng hồ máy thanh toán chậm, nên lịch sử đảo ngược. Số Lamport đi theo tin nhắn thì không đảo nhân quả.', focus: ['replica-a'], set: { mode: 'clock' } },
    { title: 'Hai nơi cùng ghi', text: 'Sân mất mạng mà cả hai bên vẫn sửa đơn 88. Người ghi sau thắng sẽ bỏ mất một bên.', focus: ['replica-a', 'replica-b'], set: { mode: 'multi' } },
    { title: 'Một dòng quá nóng', text: 'Một dòng chỉ ghi được lần lượt: trần là 1 chia cho thời gian giữ khóa.', focus: ['row'], set: { mode: 'hot' } },
  ],
  parts: [
    { id: 'app', label: 'App', name: 'App đặt sân', does: 'Gửi lệnh ghi tới primary, gửi lệnh đọc tới nơi được chọn.', fact: 'Sau khi ghi, app có thể giữ LSN để đọc cho đúng.' },
    { id: 'primary', label: 'primary', name: 'Primary', does: 'Máy duy nhất nhận ghi. Ghi WAL, commit rồi gửi cho replica.', fact: 'Với async, primary báo xong trước khi replica nhận.' },
    { id: 'replica-a', label: 'replica-a', name: 'Replica A', does: 'Nhận WAL, ghi xuống đĩa rồi áp dụng vào bảng.', fact: 'Người đọc chỉ thấy phần đã áp dụng (replay).' },
    { id: 'replica-b', label: 'replica-b', name: 'Replica B', does: 'Bản sao thứ hai, có thể lên làm primary khi cần.', fact: 'Replica chép cả lỗi: nó không thay cho backup.' },
    { id: 'wal', label: 'WAL', name: 'Nhật ký ghi trước (WAL)', does: 'Băng ghi các thay đổi theo đúng thứ tự.', fact: 'So hai LSN là biết máy nào đi xa hơn.' },
    { id: 'row', label: 'Dòng kho', name: 'Dòng số suất còn lại', does: 'Ai muốn trừ kho phải lấy khóa dòng và giữ tới khi commit.', fact: 'Giữ khóa 50 ms thì một dòng chỉ xong 20 đơn mỗi giây.' },
  ],
};
