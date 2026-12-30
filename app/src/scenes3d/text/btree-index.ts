import type { SceneText } from '../content.ts';

export const text: SceneText = {
  id: 'btree-index',
  title: 'Đọc bảng và đi B-tree',
  hint: 'Đĩa đọc theo trang. So số trang phải đọc khi quét cả bảng và khi đi qua index.',
  steps: [
    { title: 'Bảng nằm trong các trang', text: '64 đơn đặt sân nằm trong 16 trang, mỗi trang 4 đơn, theo thứ tự lúc đặt. Số chấm trên mỗi dòng là số sân. Database đọc cả trang, không đọc lẻ từng dòng.', focus: ['table'] },
    { title: 'Quét cả bảng', text: 'Không có index phù hợp thì phải đọc đủ 16 trang và thử điều kiện trên từng dòng.', focus: ['table'], set: { pos: 16, query: 'courtTime', plan: 'scan', columns: false, inserted: 0 } },
    { title: 'Cây B-tree', text: 'Index là bản sao đã sắp xếp của vài cột. `Gốc` chỉ tới `nút trong`, nút trong chỉ tới `lá`. Lá giữ khoá và địa chỉ dòng, nối nhau theo thứ tự.', focus: ['root', 'inner', 'leaf'], set: { pos: 0, index: 'court', plan: 'index', columns: false, inserted: 0 } },
    { title: 'Đi từ gốc xuống', text: 'Sân 3 từ 18h tới 20h: đọc gốc, một nút trong, một lá, rồi lấy đúng dòng trong bảng.', focus: ['root', 'leaf', 'table'], set: { pos: 6, query: 'courtTime', index: 'court', plan: 'index', cover: false, columns: false, inserted: 0 } },
    { title: 'Thứ tự cột', text: 'Index `(giờ, sân)` xếp theo giờ trước. Hỏi riêng sân 3 thì các khoá cần tìm rải khắp nơi, index không giúp được.', focus: ['leaf'], set: { pos: 0, query: 'court', index: 'time', plan: 'index', columns: false, inserted: 0 } },
    { title: 'Cái giá khi ghi', text: 'Thêm một đơn phải ghi vào bảng và vào từng index. Kéo số index rồi bấm "Thêm một đơn" để đếm.', focus: ['writes'], set: { pos: 0, indexes: 3, inserted: 1, columns: false } },
  ],
  parts: [
    { id: 'root', label: 'Gốc', name: 'Gốc của cây', does: 'Trang đầu tiên được đọc. Nó giữ vài mốc để biết đi nhánh nào.', fact: 'Trang index thật giữ hàng trăm khoá, nên cây rất thấp.' },
    { id: 'inner', label: 'Nút trong', name: 'Nút trong', does: 'Thu hẹp dần khoảng khoá cho tới khi tới đúng lá.', fact: 'B-tree là cây cân bằng: mọi lá nằm cùng một độ sâu.' },
    { id: 'leaf', label: 'Lá', name: 'Lá của cây', does: 'Giữ khoá đã sắp xếp kèm địa chỉ dòng. Cột cao hơn là sân có số lớn hơn.', fact: 'Các lá nối nhau, nên B-tree đọc khoảng rất tốt.' },
    { id: 'table', label: 'Bảng', name: 'Các trang của bảng', does: 'Dữ liệu thật, xếp theo lúc ghi chứ không theo sân hay giờ.', fact: 'PostgreSQL dùng trang 8 kB, SQLite mặc định 4 kB.' },
    { id: 'writes', label: 'Index phụ', name: 'Các index phải ghi theo', does: 'Mỗi ngăn là một index thêm trên bảng. Mỗi đơn mới phải ghi vào tất cả.', fact: 'Khoá chính và `UNIQUE` cũng được thực hiện bằng index.' },
    { id: 'columns', label: 'Theo cột', name: 'Kho lưu theo cột', does: 'Mỗi cột nằm riêng, nên báo cáo chỉ đọc cột cần dùng.', fact: 'Đổi lại, sửa từng dòng lẻ là việc kho theo cột làm kém.' },
  ],
};
