import type { SceneText } from '../content.ts';

export const text: SceneText = {
  id: 'event-loop',
  title: 'Vòng lặp sự kiện',
  hint: 'Xem từng khối việc đi từ hàng đợi lên stack. Bấm Chạy hoặc Một nhịp ở thẻ Thử thay đổi.',
  steps: [
    { title: 'Nhìn cả bàn', text: 'Chồng khung bên trái là call stack. Hai băng chuyền là hai hàng đợi. Phía sau là nơi trình duyệt chờ hộ và màn hình.' },
    { title: 'Một stack', text: 'Call stack là chồng các hàm đang chạy. Chỉ có một chồng, nên mỗi lúc chỉ một việc chạy.', focus: ['stack'], set: { scenario: 'order', pos: 2 } },
    { title: 'Việc chờ nằm ngoài stack', text: '`setTimeout`, mạng và cú bấm do trình duyệt lo. Khi tới lượt, callback vào hàng task.', focus: ['apis', 'tasks'], set: { scenario: 'order', pos: 4 } },
    { title: 'Microtask đi trước', text: 'Phần sau `await` và callback của `then` vào hàng microtask. Stack trống thì hàng này được vét sạch trước.', focus: ['micro', 'loop'], set: { scenario: 'order', pos: 7 } },
    { title: 'Rồi mới vẽ', text: 'Hết microtask thì trình duyệt mới có dịp vẽ. Sau đó loop lấy một task kế tiếp.', focus: ['loop', 'screen'], set: { scenario: 'order', pos: 9 } },
    { title: 'Việc nặng chặn tất cả', text: 'Tính 200ms thì cú bấm nằm chờ trong hàng task, màn hình đứng yên. Ở thẻ Thử thay đổi, thử chia nhỏ việc.', focus: ['stack', 'tasks'], set: { scenario: 'block', split: false, pos: 4 } },
  ],
  parts: [
    { id: 'stack', label: 'Call stack', name: 'Call stack', does: 'Chồng các hàm đang chạy. Hàm trên đỉnh xong thì rời đi.', fact: 'Stack chưa trống thì không callback nào chen vào được.' },
    { id: 'apis', label: 'Web API', name: 'Phần trình duyệt lo việc chờ', does: 'Đếm giờ, chờ mạng và nghe cú bấm ở ngoài stack.', fact: '`setTimeout(f, 0)` vẫn phải đi qua hàng task.' },
    { id: 'micro', label: 'Microtask', name: 'Hàng microtask', does: 'Giữ phần sau `await`, callback của `then` và `queueMicrotask`.', fact: 'Hàng này được chạy hết, kể cả microtask mới sinh ra.' },
    { id: 'tasks', label: 'Hàng task', name: 'Hàng task', does: 'Giữ script đầu tiên, hẹn giờ, cú bấm và tin từ server.', fact: 'Mỗi vòng event loop chỉ lấy một task.' },
    { id: 'loop', label: 'Event loop', name: 'Event loop', does: 'Vòng lặp chọn việc kế tiếp: một task, mọi microtask, rồi vẽ.', fact: '`await` nhường hàm, không tự nhường màn hình.' },
    { id: 'screen', label: 'Màn hình', name: 'Màn hình và console', does: 'Chữ in ra và những gì người dùng nhìn thấy.', fact: 'Task dài hơn 50ms được gọi là long task.' },
  ],
};
