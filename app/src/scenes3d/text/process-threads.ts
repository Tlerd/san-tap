import type { SceneText } from '../content.ts';

export const text: SceneText = {
  id: 'process-threads',
  title: 'Process, thread và goroutine',
  hint: 'Tám phiếu việc chạy trên vài nhân. Đổi cách chờ, số nhân và khóa rồi bấm Chạy.',
  steps: [
    { title: 'Hai process, hai căn phòng', text: 'App Go và PostgreSQL là hai process, mỗi bên có vùng nhớ riêng. Trong tab Thử thay đổi, cho process kia đọc trộm biến xem.', focus: ['app', 'pg'] },
    { title: 'Một bộ nhớ, nhiều goroutine', text: 'Trong một process, mọi goroutine cùng nhìn một bảng `joined`. Ai ghi thì người khác thấy.', focus: ['heap', 'goroutine'] },
    { title: 'Nhân, thread, hàng chờ', text: 'Nhân là chỗ tính thật. Thread đưa một goroutine lên nhân. Số còn lại xếp hàng.', focus: ['core', 'thread', 'queue'] },
    { title: 'Chờ database', text: 'Goroutine gửi câu hỏi rồi ngồi ở netpoller. Thread được rảnh để lấy phiếu kế tiếp.', focus: ['netpoller', 'db'], set: { mode: 'go' } },
    { title: 'Nếu thread đứng chờ', text: 'Chọn Thread đứng chờ rồi bấm Chạy. Thread đỏ lên, hàng chờ đứng yên dù nhân rảnh.', focus: ['thread', 'queue'] },
    { title: 'Đếm chung phải khóa', text: 'Tắt mutex, chọn 4 nhân rồi Chạy. `joined++` là đọc, cộng, ghi: hai nhân chen nhau thì mất lượt.', focus: ['heap', 'core'] },
  ],
  parts: [
    { id: 'app', name: 'Process app Go', label: 'Process Go', does: 'Chương trình đang chạy, có vùng nhớ riêng chứa mọi goroutine của nó.', fact: 'Process này không đọc được biến của process kia.' },
    { id: 'pg', name: 'Process PostgreSQL', label: 'Process DB', does: 'Một chương trình khác, nói chuyện với app qua kết nối mạng.', fact: 'App lỗi không sửa được bộ nhớ của PostgreSQL.' },
    { id: 'heap', name: 'Bộ nhớ chung của process', label: 'Bộ nhớ chung', does: 'Chứa biến mà các goroutine cùng dùng. Ổ khóa vàng là mutex.', fact: 'Ghi chung mà không đồng bộ là data race.' },
    { id: 'core', name: 'Nhân CPU', label: 'Nhân', does: 'Nơi lệnh thật sự chạy. Mỗi lúc một nhân chạy một thread.', fact: 'Thêm nhân không làm database trả lời nhanh hơn.' },
    { id: 'thread', name: 'Thread của hệ điều hành', label: 'Thread', does: 'Đưa một goroutine lên nhân. Chuyển sang màu đỏ khi bị kẹt chờ.', fact: 'Đổi nhân từ thread này sang thread khác là context switch, có tốn thời gian.' },
    { id: 'goroutine', name: 'Goroutine', label: 'Goroutine', does: 'Một phiếu việc do Go runtime tự xếp lịch.', fact: 'Stack ban đầu chỉ khoảng 2 KB và tự lớn khi cần.' },
    { id: 'queue', name: 'Hàng chờ chạy', label: 'Hàng chờ', does: 'Goroutine đã sẵn sàng, đợi tới lượt lên nhân.', fact: 'Go thật giữ một hàng riêng cho mỗi P, hết việc thì trộm của bàn khác.' },
    { id: 'netpoller', name: 'Netpoller', label: 'Netpoller', does: 'Giữ chỗ cho goroutine đang chờ mạng, báo khi dữ liệu tới.', fact: 'Đọc file trên đĩa thì thread có thể kẹt thật.' },
    { id: 'done', name: 'Việc đã xong', label: 'Đã xong', does: 'Goroutine kết thúc khi hàm trả về.', fact: '`main` thoát thì goroutine còn lại bị cắt ngang.' },
    { id: 'db', name: 'Database', label: 'Database', does: 'Trả lời câu SQL sau một lúc.', fact: 'Phần lớn thời gian của một request web thường là chờ.' },
  ],
};
