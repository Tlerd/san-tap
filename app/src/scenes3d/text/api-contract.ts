import type { SceneText } from '../content.ts';

export const text: SceneText = {
  id: 'api-contract',
  title: 'Đường dây giữa app và server',
  hint: 'Mỗi phong bì là một request hay response. Chọn một tình huống rồi đi từng bước.',
  steps: [
    { title: 'Request và response', text: 'App gửi, server trả kèm mã trạng thái. Mã nói cho app biết phải làm gì tiếp: sửa dữ liệu, chọn giờ khác hay chờ.', focus: ['client', 'server'], set: { mode: 'rest', case: 'taken', i: 0 } },
    { title: 'API là lời hứa', text: 'App đã cài trên máy khách chạy bản cũ rất lâu. Đổi kiểu một field là làm hỏng chúng.', focus: ['old', 'contract'], set: { mode: 'version', case: 'rename', i: 0 } },
    { title: 'Phân trang', text: 'Đếm vị trí bằng OFFSET thì danh sách xê dịch làm sót dòng. Keyset nhớ giá trị của dòng cuối.', focus: ['table'], set: { mode: 'page', case: 'offset', i: 0 } },
    { title: 'Webhook', text: 'Cổng thanh toán gọi ngược vào server. Request đó có thể giả, cũ hoặc lặp, nên phải kiểm trước khi tin.', focus: ['gateway', 'server'], set: { mode: 'webhook', case: 'dup', i: 0 } },
    { title: 'Gửi lại an toàn', text: 'Mất mạng thì app gửi lại. Idempotency key giúp server nhận ra cùng một ý định và không trừ tiền lần nữa.', focus: ['table'], set: { mode: 'idem', case: 'key', i: 0 } },
    { title: 'Hai luồng cùng ghi', text: 'Kiểm bằng `if` rồi mới ghi thì cả hai luồng đều lọt. Đặt điều kiện vào chính câu ghi.', focus: ['database'], set: { mode: 'guard', case: 'where', i: 0 } },
    { title: 'Job sống qua deploy', text: 'Ghi từng bước vào database. Gặp bước dở dang thì hỏi đối tác trước khi làm lại.', focus: ['table', 'gateway'], set: { mode: 'durable', case: 'step', i: 0 } },
  ],
  parts: [
    { id: 'client', name: 'App của khách', label: 'App', does: 'Gửi request và đọc response.', fact: 'Timeout không cho app biết server đã làm hay chưa.' },
    { id: 'old', name: 'Bên gọi thứ hai', label: 'App cũ', does: 'App bản cũ chưa cập nhật, hoặc một job chạy cùng lúc.', fact: 'Bạn không sửa được code đã cài trên máy người khác.' },
    { id: 'contract', name: 'Hợp đồng API', label: 'Hợp đồng', does: 'File mô tả gửi gì thì nhận gì, để máy so được.', fact: 'Server được nhận rộng hơn và hứa chặt hơn, không được ngược lại.' },
    { id: 'server', name: 'Server', label: 'Server', does: 'Kiểm payload, áp luật, trả mã trạng thái.', fact: 'Status code là phần mọi thành phần trên đường đi đều đọc.' },
    { id: 'database', name: 'Database', label: 'Database', does: 'Giữ dữ liệu và quyết ai được ghi.', fact: 'Số dòng bị sửa cho biết bạn có phải người được làm tiếp không.' },
    { id: 'table', name: 'Bảng ghi nhớ', label: 'Bảng', does: 'Giữ khoá, ID sự kiện, bước đã làm hay danh sách đơn.', fact: 'Ghi nhớ phải nằm ở nơi sống sót qua crash.' },
    { id: 'gateway', name: 'Bên ngoài', label: 'Bên ngoài', does: 'Cổng thanh toán hoặc phần mềm khác gọi tới và được gọi.', fact: 'Đối tác giữ sự thật về việc họ đã làm, hãy hỏi họ khi không chắc.' },
  ],
};
