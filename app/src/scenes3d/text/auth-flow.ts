import type { SceneText } from '../content.ts';

export const text: SceneText = {
  id: 'auth-flow',
  title: 'Đăng nhập, token và phân quyền',
  hint: 'Theo từng gói đi giữa người dùng, app, máy chủ đăng nhập và API. Thử cho kẻ gian chen vào.',
  steps: [
    { title: 'Bốn vai', text: '`Người dùng` thao tác trên `app`. `Máy chủ đăng nhập` kiểm bạn là ai. `API` giữ dữ liệu.', focus: ['user', 'app', 'auth', 'api'] },
    { title: 'Mật khẩu đổi lấy phiên', text: 'Server so bản băm của mật khẩu, rồi đưa một mã phiên trong cookie.', focus: ['app', 'auth'], set: { mode: 'password', attack: 'none', guard: false, pos: 3 } },
    { title: 'Yếu tố thứ hai', text: 'Mã TOTP chặn được mật khẩu lộ nhưng vẫn bị trang giả chuyển tiếp. Đổi sang passkey để so.', focus: ['user', 'thief', 'auth'], set: { mode: 'mfa', attack: 'phish', factor: 'totp', pos: 6 } },
    { title: 'Đăng nhập bằng Google', text: 'App nhận `code`, rồi đổi code lấy token. PKCE làm code bị chép trở nên vô dụng.', focus: ['app', 'auth', 'thief'], set: { mode: 'oauth', attack: 'code', guard: true, pos: 7 } },
    { title: 'Token ngắn và token dài', text: 'Access token sống ngắn, refresh token sống lâu. Xoay vòng giúp phát hiện bản bị chép.', focus: ['app', 'auth'], set: { mode: 'refresh', attack: 'stolen', guard: true, pos: 9 } },
    { title: 'Được làm gì', text: 'Đăng nhập rồi vẫn phải kiểm từng đơn và từng việc. Ô đỏ trên `bảng quyền` là chỗ đang hở.', focus: ['matrix', 'api'], set: { mode: 'role', attack: 'none', guard: false, who: 'other', act: 'view', pos: 3 } },
  ],
  parts: [
    { id: 'user', label: 'Người dùng', name: 'Người dùng và điện thoại', does: 'Gõ mật khẩu, nhận mã, chạm vân tay để ký passkey.', fact: 'Passkey gắn với tên miền, nên trang giả không dùng được.' },
    { id: 'app', label: 'App đặt sân', name: 'App phía người dùng', does: 'Gửi yêu cầu kèm cookie hoặc token.', fact: 'Cookie `HttpOnly` thì JavaScript trên trang không đọc được.' },
    { id: 'auth', label: 'Máy chủ đăng nhập', name: 'Máy chủ đăng nhập', does: 'Kiểm mật khẩu và yếu tố thứ hai, cấp phiên hoặc token.', fact: 'Mật khẩu được lưu dưới dạng băm chậm kèm salt, không lưu chữ thường.' },
    { id: 'api', label: 'API', name: 'API giữ dữ liệu', does: 'Mỗi yêu cầu kiểm: ai, làm gì, trên đơn nào.', fact: 'OWASP Top 10 xếp lỗi kiểm soát quyền truy cập đứng đầu.' },
    { id: 'thief', label: 'Kẻ gian', name: 'Kẻ gian', does: 'Dùng mật khẩu lộ, dựng trang giả, hoặc chép code và token.', fact: 'Server không biết ai cầm token, trừ khi có cách kiểm thêm.' },
    { id: 'matrix', label: 'Bảng quyền', name: 'Ma trận quyền', does: 'Hàng là khách, nhân viên cụm A, nhân viên cụm khác. Cột là xem, xác nhận, hoàn tiền.', fact: 'Nên có test cho cả những ô phải bị từ chối.' },
  ],
};
