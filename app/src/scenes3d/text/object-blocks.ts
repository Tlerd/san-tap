import type { SceneText } from '../content.ts';

export const text: SceneText = {
  id: 'object-blocks',
  title: 'Lắp object như lắp khối',
  hint: 'Bên gọi ở bên trái, ổ cắm ở giữa, các khối cắm vào ở bên phải. Đổi lựa chọn rồi xem tín hiệu đi đâu.',
  steps: [
    { title: 'Đọc hình này', text: 'Khối tím bên trái là code đang gọi. Ổ cắm ở giữa là lời hứa giữa hai bên. Dây sáng là đường lời gọi đang đi.' },
    { title: 'Đóng gói', text: 'Dữ liệu nằm trong lồng, bên ngoài chỉ đổi được qua method. Method kiểm luật trước khi sửa.', set: { mode: 'encapsulation', pick: 0, on: true } },
    { title: 'Đa hình', text: 'Ba khối cùng cắm vừa một ổ. Bên gọi chỉ viết một dòng, khối nào đang cắm thì code của khối đó chạy.', focus: ['port', 'impl'], set: { mode: 'polymorphism', pick: 1, on: false } },
    { title: 'Phiên dịch bằng Adapter', text: 'Đầu cắm của thư viện ngoài không vừa ổ của app. Adapter đứng giữa và dịch hai bên.', focus: ['adapter'], set: { mode: 'adapter', pick: 0, on: true } },
    { title: 'Bọc thêm việc', text: 'Lớp bọc giữ nguyên kiểu nên chồng lên nhau được. Thứ tự bọc đổi điều bạn thấy trong log.', focus: ['wrapper'], set: { mode: 'decorator', pick: 0, on: false } },
    { title: 'Ai chọn khối?', text: 'Một chỗ duy nhất chọn khối theo cấu hình rồi cắm vào. Code đặt sân không tự tạo nó.', focus: ['factory'], set: { mode: 'factory', pick: 0, on: false } },
  ],
  parts: [
    { id: 'caller', label: 'Bên gọi', name: 'Bên gọi (client code)', does: 'Đoạn code cần việc được làm. Nó càng biết ít về khối bên kia thì càng ít bị sửa theo.', fact: 'Đổi tên hàm hay tham số thì trình biên dịch chỉ ra mọi bên gọi.' },
    { id: 'port', label: 'Ổ cắm', name: 'Ổ cắm (interface)', does: 'Danh sách việc làm được mà bên gọi đòi hỏi. Khối nào đủ việc thì cắm vừa.', fact: 'Go không có từ khóa implements: đủ method là thỏa interface.' },
    { id: 'impl', label: 'Khối', name: 'Khối cài đặt', does: 'Code thật làm việc: công thức giá, nơi lưu, nơi gửi tin.', fact: 'Khối thay thế phải giữ đúng lời hứa, không chỉ đúng tên method.' },
    { id: 'data', label: 'Dữ liệu', name: 'Dữ liệu bên trong', does: 'Trạng thái của object, ví dụ status của đơn đặt sân.', fact: 'Invariant là điều luôn đúng về dữ liệu này trong suốt đời object.' },
    { id: 'shell', label: 'Lồng', name: 'Đóng gói (encapsulation)', does: 'Giấu dữ liệu, chỉ mở những thao tác giữ được luật.', fact: 'Go giấu ở cấp package: tên viết thường chỉ trong package đó thấy.' },
    { id: 'wrapper', label: 'Lớp bọc', name: 'Lớp bọc (decorator, middleware)', does: 'Đứng trước khối, làm thêm việc như log, thử lại, kiểm quyền rồi mới gọi vào.', fact: 'Lớp ngoài thấy lời gọi trước và thấy kết quả sau cùng.' },
    { id: 'adapter', label: 'Adapter', name: 'Adapter', does: 'Cài đặt interface của bạn bằng cách gọi thư viện của người khác.', fact: 'Nó dịch bốn chỗ lệch: tên, đơn vị và định dạng, lỗi, hành vi.' },
    { id: 'factory', label: 'Factory', name: 'Factory (hàm chọn khối)', does: 'Nhận cấu hình, tạo đúng khối và trả về dưới dạng interface.', fact: 'Truyền khối vào từ ngoài gọi là dependency injection.' },
  ],
};
