import type { SceneText } from '../content.ts';

export const text: SceneText = {
  id: 'mvc-request',
  title: 'Một request đi qua các lớp',
  hint: 'Theo quả bóng từ máy khách qua từng trạm rồi quay về. Đổi tình huống để xem nó dừng ở đâu.',
  steps: [
    { title: 'Đọc hình này', text: 'Mỗi bệ là một phần của app. Ở thẻ Thử thay đổi, bấm Một nhịp để đưa request đi từng chặng.' },
    { title: 'MVC chia ba', text: 'Controller đọc request và chọn câu trả lời. Model giữ luật và dữ liệu. View dựng thứ người dùng thấy.', focus: ['controller', 'model', 'view'], set: { mode: 'mvc', pick: 0, level: 0, i: 0 } },
    { title: 'Server HTTP', text: 'ServeMux chọn handler theo method và đường dẫn. Middleware làm việc chung và có thể chặn request giữa đường.', focus: ['router', 'middleware', 'controller'], set: { mode: 'http', pick: 1, level: 0, i: 2 } },
    { title: 'Ba tầng', text: 'Controller lo HTTP, service lo luật, repository lo SQL. Lời gọi đi từ trên xuống.', focus: ['controller', 'service', 'model'], set: { mode: 'layers', pick: 0, level: 0, i: 3 } },
    { title: 'Test chạy phần nào thật', text: 'Unit chạy service với repo giả. Tích hợp chạy repository với database thật. End-to-end chạy cả đường.', set: { mode: 'test', pick: 0, level: 0, i: 0 } },
    { title: 'Màn hình gọi API', text: 'Trong lúc chờ, màn hình phải nói là đang tải. Sau đó là có dữ liệu, rỗng hoặc lỗi.', focus: ['client'], set: { mode: 'api', pick: 0, level: 0, i: 0 } },
  ],
  parts: [
    { id: 'client', label: 'Máy khách', name: 'Máy khách (client)', does: 'Gửi request và hiện kết quả: trình duyệt, điện thoại, hoặc một test đóng vai khách.', fact: 'Client đọc status code trước khi đọc body.' },
    { id: 'router', label: 'Router', name: 'Router', does: 'Nhìn method và đường dẫn rồi chuyển request tới đúng hàm xử lý.', fact: 'Từ Go 1.22, ServeMux khai được method và tham số trên đường dẫn.' },
    { id: 'middleware', label: 'Middleware', name: 'Middleware', does: 'Việc chung cho nhiều route: log, kiểm đăng nhập, khôi phục khi panic.', fact: 'Trong Go, middleware là hàm nhận một Handler và trả một Handler.' },
    { id: 'controller', label: 'Controller', name: 'Controller (handler)', does: 'Đọc request, gọi phần nghiệp vụ, đổi kết quả thành status và câu trả lời.', fact: 'Controller mỏng: không tính giá, không viết SQL.' },
    { id: 'service', label: 'Service', name: 'Service', does: 'Giữ luật nghiệp vụ và thứ tự các bước.', fact: 'Service không biết HTTP và không biết tên cột.' },
    { id: 'model', label: 'Model', name: 'Model và repository', does: 'Trong MVC, model giữ luật và cách lưu. Trong kiến trúc ba tầng, repository chỉ lo việc lưu và đọc.', fact: 'Repository nên phân biệt "không có" với "đọc không được".' },
    { id: 'database', label: 'Database', name: 'Database', does: 'Lưu dữ liệu lâu dài và giữ các ràng buộc như không trùng khóa.', fact: 'Repo giả không tự có ràng buộc, nên vẫn cần test với database thật.' },
    { id: 'view', label: 'View', name: 'View', does: 'Đổi kết quả đã xong thành HTML hoặc JSON cho người nhận.', fact: 'View không biết luật giá và không biết SQL.' },
  ],
};
