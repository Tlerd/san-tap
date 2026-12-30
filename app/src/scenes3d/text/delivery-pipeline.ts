import type { SceneText } from '../content.ts';

export const text: SceneText = {
  id: 'delivery-pipeline',
  title: 'Đường ống build, kiểm chứng và hạ tầng',
  hint: 'Thử thứ tự layer Dockerfile, rollback có đổi schema, kiểm chữ ký nguồn gốc SLSA và chạy plan Terraform.',
  steps: [
    {
      title: 'Từ mã nguồn tới cloud production',
      text: '`Mã nguồn` đi qua `tháp layer Docker`, `CI & ký chứng nhận`, `kho artifact` rồi lên `cloud`. Song song, `Terraform` quản lý hạ tầng qua file state.',
      focus: ['source', 'builder', 'ci', 'registry', 'terraform', 'cloud'],
    },
    {
      title: 'Cache layer gãy theo dây chuyền',
      text: 'Đặt `COPY . .` trước `go mod download` khiến sửa một dòng code cũng bắt tải lại toàn bộ thư viện. Tách `go.mod` lên trên giữ nguyên cache.',
      focus: ['source', 'builder'],
      set: { mode: 'dockerfile', change: 'code', orderOptimized: true, multiStage: false, pos: 2 },
    },
    {
      title: 'Multi-stage gọn nhẹ cho production',
      text: 'Giai đoạn build giữ bộ công cụ Go, còn giai đoạn cuối chỉ chép binary vào nền `distroless` nhỏ gọn, ít gói thừa và chạy user thường.',
      focus: ['builder', 'registry'],
      set: { mode: 'dockerfile', change: 'code', orderOptimized: true, multiStage: true, pos: 3 },
    },
    {
      title: 'Build một lần, đẩy qua CI',
      text: 'Pipeline chỉ build một artifact duy nhất gắn mã commit, chạy test rồi dùng `OIDC` xin quyền ngắn hạn thay vì cất khóa cloud trong repo.',
      focus: ['builder', 'ci', 'registry'],
      set: { mode: 'cicd', strategy: 'canary', expandContract: true, pos: 3 },
    },
    {
      title: 'Rollback cần schema tương thích',
      text: 'Rollback đổi code về `v1` trong vài giây nhưng không đảo ngược schema. Dùng `expand-contract` giữ cột cũ cho tới khi chắc không bản nào còn đọc.',
      focus: ['registry', 'cloud'],
      set: { mode: 'cicd', strategy: 'rollback', expandContract: true, pos: 4 },
    },
    {
      title: 'Chứng nhận nguồn gốc SLSA',
      text: 'CI ký provenance gắn mã băm artifact với repo và commit. Nếu image trong kho bị tráo, bước kiểm chữ ký trước khi deploy sẽ chặn ngay.',
      focus: ['ci', 'registry', 'cloud'],
      set: { mode: 'supply', threat: 'tampered-artifact', verifyAll: true, pos: 3 },
    },
    {
      title: 'Đọc plan Terraform trước khi apply',
      text: 'Đổi `region` buộc xóa rồi tạo mới (`-/+`), làm mất toàn bộ database. Bật `prevent_destroy` và `deletion_protection` để plan dừng lại kịp lúc.',
      focus: ['terraform', 'cloud'],
      set: { mode: 'terraform', tfChange: 'region-replace', preventDestroy: true, pos: 2 },
    },
  ],
  parts: [
    {
      id: 'source',
      label: 'Mã nguồn & Lockfile',
      name: 'Kho mã nguồn, lockfile và .dockerignore',
      does: 'Giữ mã nguồn, khóa mã băm thư viện (go.sum, pnpm-lock) và loại file nhạy cảm khỏi build context.',
      fact: 'Lockfile đảm bảo cài đúng thứ đã xem, còn chặn install script ngăn mã độc tự chạy lúc cài.',
    },
    {
      id: 'builder',
      label: 'Tháp Layer Docker',
      name: 'Trình build Docker và các tầng layer',
      does: 'Xếp chồng layer bất biến theo chuỗi cache và tách bản chạy gọn bằng multi-stage.',
      fact: 'Xóa file ở lệnh RUN phía sau không làm nhỏ image vì layer cũ vẫn giữ nó.',
    },
    {
      id: 'ci',
      label: 'CI & Ký chứng nhận',
      name: 'Đường ống CI, quét lỗ hổng và ký SLSA',
      does: 'Chạy test tự động, sinh SBOM, dùng OIDC không lưu khóa cứng và ký provenance cho artifact.',
      fact: 'Hành động bên ngoài trong GitHub Actions nên được ghim bằng mã SHA đầy đủ thay vì tag.',
    },
    {
      id: 'registry',
      label: 'Kho Artifact',
      name: 'Kho chứa image và chữ ký provenance',
      does: 'Lưu bản đóng gói bất biến theo mã băm SHA kèm tệp chứng nhận nguồn gốc.',
      fact: 'Chữ ký chỉ có tác dụng khi bước deploy thực sự kiểm tra nó trước lúc chạy.',
    },
    {
      id: 'terraform',
      label: 'Terraform & State',
      name: 'Cấu hình HCL và sổ state từ xa có khóa',
      does: 'So cấu hình mong muốn với hạ tầng thật qua state để in ra bản plan (+, ~, -/+) trước khi sửa.',
      fact: 'File state có thể chứa bí mật, nên cần lưu ở backend riêng tư, bật khóa và phiên bản hóa.',
    },
    {
      id: 'cloud',
      label: 'Cloud Production',
      name: 'Cụm production (v1, v2 và Database)',
      does: 'Chạy song song revision cũ và mới lúc chia traffic hoặc rollback, cùng dùng chung database.',
      fact: 'Mọi thay đổi schema phải chạy được với bản code đang phục vụ trước khi deploy bản mới.',
    },
  ],
};
