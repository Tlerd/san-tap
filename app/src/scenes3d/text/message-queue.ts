import type { SceneText } from '../content.ts';

export const text: SceneText = {
  id: 'message-queue',
  title: 'Băng chuyền tin nhắn',
  hint: 'Đơn đặt sân thành tin, chạy trên ba partition tới bên nhận. Chọn một chuyện rồi bấm Chạy.',
  steps: [
    { title: 'Gửi vào, lấy ra', text: 'Producer (bên gửi) đặt tin lên băng. Consumer (bên nhận) lấy ở đầu kia. Hai bên không gọi thẳng nhau.', focus: ['producer', 'partition', 'consumer'], set: { mode: 'log' } },
    { title: 'Partition giữ thứ tự', text: 'Mỗi băng là một partition. Tin cùng key (ở đây là số sân) luôn vào cùng một băng, nên giữ được thứ tự.', focus: ['partition'], set: { mode: 'order', keyed: true } },
    { title: 'Mỗi group một offset', text: 'Ghim đỏ và ghim tím là offset của hai group: chỗ mỗi bên đã đọc tới. Đọc xong tin vẫn nằm đó.', focus: ['consumer', 'group2'], set: { mode: 'log', groups: 2, kind: 'log' } },
    { title: 'Lag', text: 'Tin vào nhanh hơn tốc độ làm thì dồn lại. Số tin chưa làm gọi là lag. Trong tab Thử thay đổi, đổi số consumer.', focus: ['consumer'], set: { mode: 'load' } },
    { title: 'Phát lại', text: 'Log còn giữ tin nên có thể đọc lại từ đầu để dựng lại bảng. Handler gửi thư mà chạy lại thì khách nhận thư lần nữa.', focus: ['group2'], set: { mode: 'replay' } },
    { title: 'Outbox', text: 'Ghi đơn và ghi ý định gửi trong cùng một transaction. Relay đọc bảng outbox rồi gửi, nên chết giữa chừng vẫn gửi lại được.', focus: ['database', 'outbox', 'relay'], set: { mode: 'outbox' } },
  ],
  parts: [
    { id: 'producer', name: 'Producer (bên gửi)', label: 'Producer', does: 'Service đặt sân, đưa tin vào broker.', fact: 'Producer không cần biết có bao nhiêu bên nhận.' },
    { id: 'partition', name: 'Partition', label: 'Partition', does: 'Một log chỉ ghi thêm vào cuối. Topic chia thành nhiều partition.', fact: 'Thứ tự chỉ được giữ trong một partition.' },
    { id: 'consumer', name: 'Consumer group', label: 'Consumer', does: 'Các bản chạy cùng một group chia nhau các partition.', fact: 'Consumer nhiều hơn partition thì có bản ngồi không.' },
    { id: 'group2', name: 'Group thứ hai', label: 'Group báo cáo', does: 'Đọc cùng những tin đó cho việc khác, giữ offset riêng.', fact: 'Thêm một bên nghe không phải sửa bên gửi.' },
    { id: 'dlq', name: 'Dead letter queue', label: 'DLQ', does: 'Chỗ cất tin không xử lý được, để nó không chặn tin sau.', fact: 'DLQ phá thứ tự: tin sau cùng key có thể chạy trước.' },
    { id: 'database', name: 'Database', label: 'Database', does: 'Lưu đơn đặt sân.', fact: 'Không có transaction nào ôm cả database lẫn broker.' },
    { id: 'outbox', name: 'Bảng outbox', label: 'Outbox', does: 'Các tin cần gửi, ghi cùng transaction với đơn.', fact: 'Outbox cho gửi ít nhất một lần, nên bên nhận phải chịu được tin trùng.' },
    { id: 'relay', name: 'Relay', label: 'Relay', does: 'Đọc dòng chờ gửi, gửi đi, rồi đánh dấu đã gửi.', fact: 'Relay chết thì handler vẫn trả 201: hãy theo dõi dòng chờ cũ nhất.' },
  ],
};
