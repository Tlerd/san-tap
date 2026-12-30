import type { SceneText } from '../content.ts';

export const text: SceneText = {
  id: 'disk-storage',
  title: 'Từ biến trong app xuống ổ đĩa',
  hint: 'Đưa đơn đặt sân qua RAM, SSD và backup, rồi gây sự cố xem cái gì còn.',
  steps: [
    { title: 'Biến trong app', text: 'Đơn mới chỉ nằm trong RAM của process. Process chết là mất.', focus: ['app'] },
    { title: 'write chưa phải là cất', text: '`write` chép đơn vào page cache, vẫn là RAM, nên trả về rất nhanh. Ô vàng là chưa xuống ổ.', focus: ['app', 'cache'] },
    { title: 'fsync', text: '`fsync` đẩy xuống SSD rồi mới trả về. Từ lúc này mất điện không mất đơn.', focus: ['cache', 'controller', 'block'] },
    { title: 'SSD không ghi đè tại chỗ', text: 'Sửa đơn rồi fsync: bản mới vào trang trống, trang cũ thành rác. SSD dọn cả block khi cần.', focus: ['ssd'] },
    { title: 'Replica đi theo cả lỗi', text: 'Replica nhận mọi thay đổi, kể cả lệnh xóa nhầm. Nó chống máy hỏng, không chống dữ liệu sai.', focus: ['ssd', 'replica'] },
    { title: 'Backup', text: 'Backup là ảnh chụp một thời điểm, nằm ở nơi khác. Khôi phục được, nhưng mất phần ghi sau lúc chụp.', focus: ['backup'] },
  ],
  parts: [
    { id: 'app', name: 'Process của app', label: 'App', does: 'Giữ đơn trong biến trước khi ghi ra file.', fact: 'Process chết thì biến mất theo.' },
    { id: 'cache', name: 'Page cache của kernel', label: 'Page cache', does: 'Vùng RAM giữ nội dung file, ghi xuống ổ sau.', fact: '`write` thành công không bảo đảm dữ liệu đã xuống đĩa.' },
    { id: 'ssd', name: 'Ổ SSD', label: 'SSD', does: 'Giữ dữ liệu cả khi mất điện, trên các chip nhớ flash.', fact: 'File mới tạo còn cần fsync cả thư mục chứa nó.' },
    { id: 'controller', name: 'Chip điều khiển SSD', label: 'Controller', does: 'Chọn trang trống để ghi bản mới và dọn block cũ.', fact: 'Ghi rải rác nhiều làm SSD phải dọn nhiều.' },
    { id: 'block', name: 'Block và trang flash', label: 'Block', does: 'Mỗi block gồm nhiều trang. Trong hình mỗi block bốn trang cho dễ nhìn.', fact: 'Flash ghi theo trang nhưng xóa theo cả block.' },
    { id: 'replica', name: 'Replica ở máy khác', label: 'Replica', does: 'Chép theo mọi thay đổi của máy chính.', fact: 'Replica không thay được backup.' },
    { id: 'backup', name: 'Bản backup', label: 'Backup', does: 'Bản chụp cất riêng, chỉ đổi khi bạn sao lưu lại.', fact: 'Backup chưa khôi phục thử thì chỉ là hy vọng.' },
  ],
};
