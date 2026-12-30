import type { SceneText } from '../content.ts';

export const text: SceneText = {
  id: 'render-pipeline',
  title: 'Đường đi của một trang web',
  hint: 'Từ file nguồn tới màn hình của khách. Chọn chuyện muốn xem ở thẻ Thử thay đổi, rồi bấm Chạy.',
  steps: [
    { title: 'Nhìn cả đường', text: 'Code đi từ file nguồn qua bundler tới server. Trang đi từ server qua cache tới màn hình của khách.' },
    { title: 'Build', text: 'Bundler đổi TSX thành JavaScript, bỏ code thừa và đặt tên file kèm hash.', focus: ['src', 'bundler', 'server'], set: { mode: 'build', split: true, pos: 3 } },
    { title: 'Server dựng HTML', text: 'Với SSR, server lấy dữ liệu rồi gửi HTML có sẵn nội dung.', focus: ['server', 'api', 'browser'], set: { mode: 'load', ssr: true, pos: 1 } },
    { title: 'Thấy chưa phải bấm được', text: 'Nội dung hiện trước. Nút chỉ chạy sau khi JavaScript tới và hydrate xong.', focus: ['browser'], set: { mode: 'load', ssr: true, pos: 2 } },
    { title: 'Bản giữ trong máy', text: 'Cache ở trình duyệt trả lời nhanh, kể cả khi mất mạng. Đổi lại, nó có thể cũ.', focus: ['cache', 'browser'], set: { mode: 'offline', networkFirst: true, offline: true, pos: 1 } },
    { title: 'Người không nhìn màn hình', text: 'Trình đọc màn hình đọc cây trợ năng, không đọc hình. Thẻ đúng thì nó đọc đúng.', focus: ['reader', 'browser'], set: { mode: 'a11y', button: true, pos: 2 } },
    { title: 'Test như người dùng', text: 'Test bấm nút và chờ chữ hiện. Chờ theo giờ cố định thì lúc xanh lúc đỏ.', focus: ['tester', 'browser'], set: { mode: 'test', waitState: false, pos: 3 } },
  ],
  parts: [
    { id: 'src', label: 'Mã nguồn', name: 'File nguồn', does: 'TSX, TypeScript và `package.json` bạn viết.', fact: 'Vite xóa kiểu nhưng không kiểm kiểu.' },
    { id: 'bundler', label: 'Bundler', name: 'Bundler', does: 'Gom module thành ít file, bỏ code không ai dùng, tách chunk.', fact: 'File có hash trong tên có thể cache rất lâu.' },
    { id: 'server', label: 'Server', name: 'Server web', does: 'Giữ file build và có thể dựng HTML cho từng request.', fact: 'Server vẫn phải kiểm lại mọi thứ trình duyệt gửi lên.' },
    { id: 'api', label: 'Database', name: 'Database', does: 'Giữ bản gốc của dữ liệu.', fact: 'Thứ nằm ở trình duyệt chỉ là bản sao có tuổi.' },
    { id: 'cache', label: 'Cache trình duyệt', name: 'Cache trong trình duyệt', does: 'Giữ bản sao dữ liệu hay file, do thư viện hoặc service worker quản.', fact: 'Service worker chỉ chạy trên HTTPS hoặc localhost.' },
    { id: 'browser', label: 'Trình duyệt', name: 'Trình duyệt', does: 'Tải, chạy JavaScript, vẽ màn hình và nhận cú bấm.', fact: 'Hydration cần HTML ở client giống HTML server đã gửi.' },
    { id: 'reader', label: 'Trình đọc màn hình', name: 'Trình đọc màn hình', does: 'Đọc thành tiếng vai trò và tên của từng phần tử.', fact: 'Gắn `role="button"` không thêm focus hay phím Enter.' },
    { id: 'tester', label: 'Test', name: 'Test tự động', does: 'Bấm và kiểm như người dùng, chạy lại sau mỗi lần sửa.', fact: 'Retry giúp thấy test chập chờn, không chữa nó.' },
  ],
};
