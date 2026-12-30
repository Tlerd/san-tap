import type { SceneText } from '../content.ts';

export const text: SceneText = {
  id: 'llm-agent',
  title: 'Model, công cụ và vòng agent',
  hint: 'Model chỉ trả lời hoặc xin gọi công cụ. Code của bạn quyết định chạy gì.',
  steps: [
    { title: 'Code đứng giữa', text: 'Model không tự làm gì ngoài đời thật. **Code của bạn** gửi chữ cho nó, đọc câu trả lời rồi quyết định làm gì.', focus: ['app', 'model'] },
    { title: 'Gửi cả ngữ cảnh mỗi lần', text: 'API không nhớ. Mỗi lần gọi, code gửi lại lời dặn và cả lịch sử, nằm gọn trong **context window**.', focus: ['app', 'context'], path: ['user', 'app', 'model'], set: { mode: 'call' } },
    { title: 'Đọc lý do dừng', text: 'HTTP 200 chưa đủ. `stop_reason` là `max_tokens` thì câu trả lời bị cắt, không được dùng.', focus: ['model', 'app'], set: { mode: 'call' } },
    { title: 'Model chỉ xin, code mới chạy', text: 'Model trả về yêu cầu gọi công cụ. Cổng duyệt và kiểm quyền nằm ở phía code.', focus: ['gate', 'mcp'], path: ['model', 'app', 'gate', 'mcp', 'data'], set: { mode: 'tools' } },
    { title: 'Đo trước khi đổi prompt', text: 'Chạy lại một bộ tình huống cố định và chấm **kết quả**, không chỉ câu chữ.', focus: ['eval'], set: { mode: 'eval' } },
    { title: 'Agent viết code', text: 'File đã đọc và kết quả lệnh đều chiếm chỗ. "Đã xong" chỉ tin được sau khi có diff và test.', focus: ['context', 'data'], set: { mode: 'code' } },
  ],
  parts: [
    { id: 'user', label: 'Người dùng', name: 'Người dùng', does: 'Nhắn yêu cầu bằng lời thường.', fact: 'Chữ người dùng gõ là dữ liệu không tin được.' },
    { id: 'app', label: 'Code', name: 'Code của bạn', does: 'Dựng ngữ cảnh, gọi model, kiểm đầu ra và chạy công cụ.', fact: 'Danh tính người dùng do server biết, không để model điền.' },
    { id: 'model', label: 'Model', name: 'Model ngôn ngữ', does: 'Đọc ngữ cảnh rồi sinh từng token: một câu trả lời hoặc một yêu cầu gọi công cụ.', fact: 'Cùng một prompt có thể cho câu trả lời khác nhau.' },
    { id: 'context', label: 'Context', name: 'Context window', does: 'Mọi thứ model nhìn thấy trong một lần: lời dặn, công cụ, lịch sử, kết quả.', fact: 'Định nghĩa công cụ cũng tốn chỗ.' },
    { id: 'gate', label: 'Cổng duyệt', name: 'Người duyệt', does: 'Chặn hành động khó đảo ngược cho tới khi có người đồng ý.', fact: 'Hỏi quá nhiều thì người ta bấm đồng ý theo quán tính.' },
    { id: 'mcp', label: 'MCP', name: 'MCP server', does: 'Cung cấp công cụ qua một giao thức chung. Mỗi ngăn kéo là một công cụ.', fact: 'Client hỏi tools/list rồi gọi tools/call.' },
    { id: 'data', label: 'Dữ liệu', name: 'Database hoặc repo', does: 'Nơi công cụ đọc và ghi thật.', fact: 'Công cụ idempotent gọi nhiều lần cũng như một lần.' },
    { id: 'eval', label: 'Eval', name: 'Bộ eval', does: 'Mười tình huống có tiêu chí đạt, chạy lại mỗi khi đổi prompt hay model.', fact: '45/50 task đạt còn sai số khoảng ±8 điểm.' },
  ],
};
