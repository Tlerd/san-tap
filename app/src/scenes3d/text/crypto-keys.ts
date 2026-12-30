import type { SceneText } from '../content.ts';

export const text: SceneText = {
  id: 'crypto-keys',
  title: 'Khóa, mật mã, xóa dữ liệu và kho file',
  hint: 'Thử từng công cụ mật mã, tách khóa khỏi database, áp sổ xóa sau backup và chặn file giả qua cổng kiểm.',
  steps: [
    {
      title: 'Sáu trạm bảo vệ dữ liệu',
      text: '`Trạm gửi` đưa dữ liệu qua `khối mật mã` để băm, ký hoặc mã hóa bằng khóa từ `kho khóa KMS`, rồi lưu xuống `database` hoặc `kho file`.',
      focus: ['sender', 'crypto', 'vault', 'db', 'storage'],
    },
    {
      title: 'Hash không chứng minh ai gửi',
      text: 'Hàm băm `SHA-256` không có khóa. Kẻ gian sửa nội dung webhook rồi tự băm lại, server vẫn thấy khớp và nhận đơn giả.',
      focus: ['sender', 'crypto', 'attacker'],
      set: { mode: 'crypto', primitive: 'hash', tamper: true, pos: 3 },
    },
    {
      title: 'HMAC, AEAD và chữ ký khóa bằng bí mật',
      text: 'Thêm khóa từ `kho khóa KMS`: `HMAC` chống giả webhook, `AES-GCM` phát hiện sửa từng byte, còn chữ ký `Ed25519` cho nhiều bên kiểm mà không ai giả được.',
      focus: ['vault', 'crypto', 'attacker'],
      set: { mode: 'crypto', primitive: 'hmac', tamper: true, pos: 4 },
    },
    {
      title: 'Tách master key khỏi database',
      text: 'Mã hóa phong bì cất `DEK` đã gói cạnh bản mã, còn `KEK` nằm riêng trong `KMS`. Mất bản sao database mà thiếu KMS thì 0 bản ghi bị lộ.',
      focus: ['vault', 'db', 'attacker'],
      set: { mode: 'vault', vaultAction: 'breach', keyPlace: 'kms', pos: 3 },
    },
    {
      title: 'Xoay khóa không ngắt phiên',
      text: 'Khi xoay `KEK`, thêm khóa v2 sống chung với v1 rồi chỉ gói lại các `DEK`, không cần mã hóa lại toàn bộ bảng dữ liệu.',
      focus: ['vault', 'db'],
      set: { mode: 'vault', vaultAction: 'rotate', overlap: true, pos: 3 },
    },
    {
      title: 'Sổ xóa sau khi khôi phục backup',
      text: 'Chỉ ẩn cờ `deleted_at` thì khôi phục backup sẽ làm khách cũ sống lại. Ghi `sổ xóa` tách biệt và áp lại trước khi mở traffic.',
      focus: ['db'],
      set: { mode: 'privacy', erasureMethod: 'erasure-log', restoreBackup: true, pos: 3 },
    },
    {
      title: 'Chặn file giả trước khi vào kho',
      text: 'Không tin đuôi hay `Content-Type`. Đặt trần cỡ, kiểm `magic bytes`, mã hóa lại ảnh, cất ở `kho file` tách origin và phát bằng `signed URL`.',
      focus: ['crypto', 'storage'],
      set: { mode: 'upload', uploadDefense: 'full-pipeline', fileKind: 'polyglot-html', pos: 2 },
    },
  ],
  parts: [
    {
      id: 'sender',
      label: 'Trạm gửi',
      name: 'Trạm gửi (client hoặc đối tác)',
      does: 'Gửi webhook thanh toán, yêu cầu xóa tài khoản hoặc tải ảnh sân lên hệ thống.',
      fact: 'Mọi dữ liệu đến từ client, kể cả tên file và Content-Type, đều có thể bị tự sửa.',
    },
    {
      id: 'crypto',
      label: 'Khối mật mã',
      name: 'Khối xử lý mật mã và kiểm tra',
      does: 'Tính HMAC, mã hóa AES-GCM với nonce mới, kiểm chữ ký Ed25519 và lọc đầu vào trước khi lưu.',
      fact: 'Không bao giờ dùng lại cùng một nonce với cùng một khóa trong AES-GCM.',
    },
    {
      id: 'vault',
      label: 'Kho khóa KMS',
      name: 'Kho khóa tách biệt (KMS / Secret Manager)',
      does: 'Giữ khóa chính (KEK) và khóa ký riêng, cấp quyền đọc theo dịch vụ và hỗ trợ xoay khóa nhiều phiên bản.',
      fact: 'Đặt khóa cạnh database giống như khóa tủ rồi treo chìa ngay trên cửa tủ.',
    },
    {
      id: 'db',
      label: 'Database & Backup',
      name: 'Database, bản sao lưu và sổ xóa',
      does: 'Lưu bản mã, khóa dữ liệu (DEK) đã gói, bản sao lưu định kỳ và bảng sổ xóa tách riêng.',
      fact: 'Dữ liệu đã mã hóa vẫn là dữ liệu cá nhân theo Luật 91/2025/QH15.',
    },
    {
      id: 'storage',
      label: 'Kho file & Quarantine',
      name: 'Kho file tách origin và cổng quarantine',
      does: 'Kiểm magic bytes, giải mã lại ảnh, cách ly quét mã độc và cấp URL ký sẵn sống ngắn.',
      fact: 'Phục vụ file người dùng ở origin riêng ngăn script lạ chạm cookie của app chính.',
    },
    {
      id: 'attacker',
      label: 'Kẻ gian',
      name: 'Kẻ tấn công hoặc người lấy trộm bản sao',
      does: 'Thử sửa gói tin trên đường đi, tải bản sao database bị lộ hoặc gửi file HTML giả làm ảnh.',
      fact: 'Xoay khóa sau khi đã lộ không cứu được dữ liệu cũ đã bị chép, chỉ chặn thiệt hại về sau.',
    },
  ],
};
