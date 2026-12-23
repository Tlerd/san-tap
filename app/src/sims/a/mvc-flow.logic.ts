// Đường đi của một request "Đặt sân" qua MVC, với controller gọn hoặc controller ôm hết.
export type Input = { fat: boolean; api: boolean };
export type Box = 'Trình duyệt' | 'App React Native' | 'Router' | 'Controller' | 'Model' | 'Database' | 'View';
export type Hop = { at: Box; does: string; data: string };

export const boxes = ({ fat, api }: Input): Box[] => [api ? 'App React Native' : 'Trình duyệt', 'Router', 'Controller', ...(fat ? [] : (['Model'] as Box[])), 'Database', 'View'];

export function hops({ fat, api }: Input): Hop[] {
  const client: Box = api ? 'App React Native' : 'Trình duyệt';
  const start: Hop[] = [
    { at: client, does: api ? 'Bấm "Đặt sân", gửi JSON' : 'Gửi form "Đặt sân"', data: api ? 'POST /api/bookings {"courtId":3,"start":"19:00","hours":1}' : 'POST /bookings  courtId=3&start=19:00&hours=1' },
    { at: 'Router', does: 'So đường dẫn và method, chọn hàm xử lý', data: `POST ${api ? '/api' : ''}/bookings → BookingController.create` },
  ];
  const middle: Hop[] = fat
    ? [
        { at: 'Controller', does: 'Đọc request, tự kiểm tra, tự tính giá, tự viết SQL', data: 'if hour >= 17 { price = 200000 } else { price = 120000 }' },
        { at: 'Database', does: 'Chạy câu SQL do controller viết', data: "SELECT … WHERE court_id=3 …; INSERT INTO booking (3,'19:00',200000,'PENDING')" },
        { at: 'Controller', does: 'Tự đổi dòng dữ liệu thành kết quả', data: 'row{id:41, price:200000, status:"PENDING"}' },
      ]
    : [
        { at: 'Controller', does: 'Đọc và kiểm tra hình dạng dữ liệu, rồi gọi Model', data: 'booking.Request(courtId=3, start=19:00, hours=1)' },
        { at: 'Model', does: 'Áp luật: giờ cao điểm, không trùng lịch', data: 'giá = 200000 (ví dụ), trạng thái = PENDING' },
        { at: 'Database', does: 'Lưu và trả về dòng mới', data: "INSERT INTO booking (3,'19:00',200000,'PENDING') → id 41" },
        { at: 'Model', does: 'Trả đối tượng Booking cho controller', data: 'Booking{ID:41, Price:200000, Status:PENDING}' },
        { at: 'Controller', does: 'Chọn view và mã trạng thái', data: '201 Created + Booking' },
      ];
  const end: Hop[] = api
    ? [
        { at: 'View', does: 'Serializer đổi Booking thành JSON', data: '{"id":41,"price":200000,"status":"PENDING"}' },
        { at: client, does: 'Màn hình React Native tự vẽ từ JSON', data: '<Text>Chờ chủ sân xác nhận · 200.000đ</Text>' },
      ]
    : [
        { at: 'View', does: 'Template trên server dựng HTML', data: '<h1>Đã gửi yêu cầu</h1><p>Sân 3, 19:00 · 200.000đ</p>' },
        { at: client, does: 'Hiện trang HTML nhận được', data: 'Trang "Đã gửi yêu cầu"' },
      ];
  return [...start, ...middle, ...end];
}

export function controllerKnows({ fat, api }: Input): string[] {
  const base = ['HTTP: đọc request, mã trạng thái', api ? 'Dạng JSON trả về' : 'Chọn template HTML'];
  return fat ? [...base, 'Luật giá giờ cao điểm', 'Luật trùng lịch', 'Tên bảng, tên cột, câu SQL', 'Trạng thái booking'] : [...base, 'Gọi hàm nào của Model'];
}

export type TestCase = { name: string; needs: string[]; hard: boolean };

export function tests({ fat, api }: Input): TestCase[] {
  const rule = (name: string): TestCase => ({ name, needs: fat ? ['HTTP request giả', 'database'] : ['gọi thẳng hàm Model'], hard: fat });
  return [
    rule('Giá 19:00 là giờ cao điểm'),
    { ...rule('Không đặt trùng khung giờ'), needs: fat ? ['HTTP request giả', 'database'] : ['Model', 'database (hoặc repo giả)'] },
    { name: api ? 'Trả 201 và JSON đúng dạng' : 'Trả trang đúng', needs: ['HTTP request giả'], hard: false },
  ];
}
