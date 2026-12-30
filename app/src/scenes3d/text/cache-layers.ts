import type { SceneText } from '../content.ts';

export const text: SceneText = {
  id: 'cache-layers',
  title: 'Các tầng cache',
  hint: 'Một request đi từ trình duyệt tới database và dừng ở tầng đầu tiên có bản còn hạn. Thử ở thẻ Thử thay đổi.',
  steps: [
    { title: 'Năm tầng', text: 'Trình duyệt, CDN, app, Redis, database. Request đi từ trái sang phải cho tới khi có tầng trả được.' },
    { title: 'Gần nhất trước', text: 'Trình duyệt còn bản tươi thì dùng luôn. Request không rời máy khách.', focus: ['browser'], set: { mode: 'path' } },
    { title: 'CDN ở gần người dùng', text: 'CDN giữ bản chung cho nhiều người. Khóa cache quyết định ai nhận bản nào.', focus: ['cdn'], path: ['browser', 'cdn'], set: { mode: 'path' } },
    { title: 'App hỏi Redis', text: 'Miss ở CDN thì request tới app. App hỏi Redis trước khi hỏi database.', focus: ['app', 'redis'], path: ['cdn', 'app', 'redis'], set: { mode: 'path' } },
    { title: 'Cuối cùng là database', text: 'Database giữ bản gốc. Trên đường về, mỗi tầng cất một bản có hạn.', focus: ['app', 'db'], path: ['app', 'db'], set: { mode: 'path' } },
    { title: 'Bản sao có thể cũ', text: 'Sửa giá ở database không tự sửa các bản sao. Phải biết ai xóa, hoặc bao lâu thì hết hạn.', set: { mode: 'path' } },
  ],
  parts: [
    { id: 'browser', label: 'Trình duyệt', name: 'Cache trình duyệt', does: 'Cache riêng của một người, theo header `Cache-Control`.', fact: 'Purge CDN không xóa được bản trong trình duyệt.' },
    { id: 'cdn', label: 'CDN', name: 'CDN', does: 'Máy chủ gần người dùng giữ bản chung của response.', fact: 'Thiếu một thứ trong khóa cache là người này thấy dữ liệu người kia.' },
    { id: 'app', label: 'App', name: 'Server của app', does: 'Chạy cache-aside: hỏi cache, miss thì đọc database rồi ghi lại.', fact: 'Khi sửa dữ liệu, ghi database rồi mới xóa key.' },
    { id: 'redis', label: 'Redis', name: 'Redis', does: 'Giữ bản sao trong bộ nhớ, mỗi key có thể có TTL.', fact: 'Key có thể mất trước hạn khi bộ nhớ đầy.' },
    { id: 'db', label: 'Database', name: 'Database', does: 'Nguồn sự thật. Cache càng trúng thì nó càng rảnh.', fact: 'Hit ratio tụt từ 99% còn 90% là tải database gấp mười.' },
  ],
};
