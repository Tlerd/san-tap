import type { SceneText } from '../content.ts';

export const text: SceneText = {
  id: 'data-structures',
  title: 'Tìm trong từng cấu trúc',
  hint: 'Chọn một cấu trúc, bấm Chạy và đếm số chỗ phải xem. Rồi tăng n để thấy chi phí lớn ra sao.',
  steps: [
    { title: 'Đếm số chỗ phải xem', text: 'Ở thẻ Thử thay đổi, bấm Một nhịp để đi từng chỗ. Ô vàng là chỗ đang xem, ô tím là chỗ đã xem, ô xanh lá là thứ tìm thấy.' },
    { title: 'Mảng: xem từng ô', text: 'Mảng chưa sắp không cho manh mối nào, nên phải dò từ đầu: `O(n)`. Nếu đã sắp, xem ô giữa rồi bỏ một nửa: `O(log n)`.', focus: ['array'], set: { kind: 'array', query: 'hit', worst: false, i: 12 } },
    { title: 'Bảng băm: nhảy thẳng tới ô', text: 'Hàm băm đổi khóa thành số ô. Ở đây là chia 8 lấy dư, hàm thật phức tạp hơn. Trong ô chỉ còn một hai khóa phải so.', focus: ['hash'], set: { kind: 'hash', query: 'hit', worst: false, i: 2 } },
    { title: 'Cây: mỗi bước bỏ một nhánh', text: 'Khóa nhỏ ở bên trái, khóa lớn ở bên phải. Cây cân thì 15 khóa chỉ cần tối đa 4 bước.', focus: ['tree'], set: { kind: 'tree', query: 'hit', worst: false, i: 4 } },
    { title: 'Đồ thị: loang theo từng lớp', text: 'BFS thăm bạn của bạn theo từng lớp, dùng một hàng đợi và nhớ người đã thăm. Người số 11 không nối với ai nên không bao giờ tới được.', focus: ['graph'], set: { kind: 'graph', query: 'hit', worst: false, i: 9 } },
    { title: 'Bloom filter: chỉ vài bit', text: 'Mỗi tên bật 3 bit. Hỏi mà gặp một bit 0 thì chắc chắn chưa thêm. Toàn 1 thì chỉ là "có thể".', focus: ['bloom'], set: { kind: 'bloom', query: 'miss', worst: false, i: 2 } },
  ],
  parts: [
    { id: 'array', label: 'Mảng', name: 'Mảng (array, slice)', does: 'Các ô nằm liền nhau trong bộ nhớ. Biết số thứ tự thì tới ngay, biết giá trị thì phải tìm.', fact: 'Tìm nhị phân trong 1 triệu phần tử đã sắp cần tối đa 20 bước.' },
    { id: 'hash', label: 'Bảng băm', name: 'Bảng băm (hash table)', does: 'Đổi khóa thành số ô bằng hàm băm. `map` của Go là một bảng băm.', fact: 'Trung bình O(1), nhưng tốn thêm bộ nhớ và không giữ thứ tự.' },
    { id: 'tree', label: 'Cây', name: 'Cây tìm kiếm', does: 'Mỗi nút có nhánh nhỏ hơn và nhánh lớn hơn, nên giữ được thứ tự và tìm nhanh.', fact: 'Index của database thường là B-tree, một cây mỗi nút chứa nhiều khóa.' },
    { id: 'graph', label: 'Đồ thị', name: 'Đồ thị (graph)', does: 'Các đỉnh nối nhau bằng cạnh, ví dụ người chơi đã đánh cùng nhau.', fact: 'Lần đầu BFS chạm một đỉnh là đường ít cạnh nhất tới đó.' },
    { id: 'bloom', label: 'Bloom filter', name: 'Bloom filter', does: 'Một mảng bit và vài hàm băm, trả lời "chắc chắn chưa có" hoặc "có thể có".', fact: 'Sai 1% tốn khoảng 9,6 bit mỗi khóa, không cần lưu khóa.' },
  ],
};
