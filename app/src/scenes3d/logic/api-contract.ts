/** Kịch bản của cảnh hợp đồng API: mỗi tình huống là một dãy khung hình, mỗi khung là một gói đi từ đâu tới đâu. */

export type ApiMode = 'rest' | 'screen' | 'page' | 'version' | 'webhook' | 'graphql' | 'idem' | 'guard' | 'durable';
export type Spot = 'client' | 'old' | 'server' | 'database' | 'table' | 'gateway' | 'contract';
export type Tone = 'ink' | 'court' | 'red' | 'mark';
export type Frame = {
  from: Spot;
  to: Spot;
  /** Chữ ngắn trên gói tin. */
  tag: string;
  tone: Tone;
  /** Bảng nhỏ cạnh server: dòng đầu là tên bảng. */
  rows: string[];
  text: string;
};
export type ApiState = { mode: ApiMode; case: string; i: number };

const f = (from: Spot, to: Spot, tag: string, text: string, rows: string[] = [], tone: Tone = 'ink'): Frame => ({ from, to, tag, tone, rows, text });

export const CASES: Record<ApiMode, { id: string; label: string }[]> = {
  rest: [{ id: 'ok', label: 'Đúng' }, { id: 'bad', label: 'Sai kiểu' }, { id: 'rule', label: 'Sai luật' }, { id: 'taken', label: 'Đã có người' }, { id: 'bug', label: 'Server lỗi' }],
  screen: [{ id: 'many', label: 'Gọi nhiều lần' }, { id: 'one', label: 'Một endpoint' }, { id: 'scan', label: 'GET làm đổi dữ liệu' }, { id: 'post', label: 'Hỏi rồi POST' }],
  page: [{ id: 'offset', label: 'OFFSET' }, { id: 'keyset', label: 'Keyset' }],
  version: [{ id: 'add', label: 'Thêm field' }, { id: 'rename', label: 'Đổi kiểu' }, { id: 'expand', label: 'Gửi cả hai' }],
  webhook: [{ id: 'good', label: 'Thật' }, { id: 'fake', label: 'Giả' }, { id: 'old', label: 'Phát lại' }, { id: 'dup', label: 'Gửi hai lần' }],
  graphql: [{ id: 'n1', label: 'N+1' }, { id: 'loader', label: 'Loader' }, { id: 'null', label: 'Null lan lên' }],
  idem: [{ id: 'none', label: 'Không có khoá' }, { id: 'key', label: 'Idempotency key' }, { id: 'changed', label: 'Khoá cũ, tiền khác' }],
  guard: [{ id: 'ifcode', label: 'if trong code' }, { id: 'where', label: 'UPDATE có điều kiện' }, { id: 'fence', label: 'Fencing token' }, { id: 'timer', label: 'Trả tiền đua hết hạn' }],
  durable: [{ id: 'none', label: 'Không ghi bước' }, { id: 'step', label: 'Ghi từng bước' }],
};

export function caseOf(s: ApiState): string {
  return CASES[s.mode].some((c) => c.id === s.case) ? s.case : CASES[s.mode][0].id;
}

export function frames(s: ApiState): Frame[] {
  const k = caseOf(s);
  switch (s.mode) {
    case 'rest': {
      const req = f('client', 'server', 'POST /bookings', 'App gửi yêu cầu đặt sân 3 lúc 19:00.');
      if (k === 'bad') return [req, f('server', 'client', '400', '`courtId` là chữ "ba" thay vì số: 400. App phải sửa dữ liệu gửi đi.', [], 'red')];
      if (k === 'rule') return [req, f('server', 'client', '422', 'Giờ kết thúc trước giờ bắt đầu: đọc được nhưng vô lý, trả 422.', [], 'red')];
      const ask = f('server', 'database', 'INSERT', 'Payload hợp lệ. Server hỏi database xem giờ đó còn trống không.');
      if (k === 'taken') return [req, ask, f('database', 'server', 'trùng', 'Khung giờ đã có người.'), f('server', 'client', '409', '409 kèm mã SLOT_TAKEN: app rẽ nhánh theo mã, không đọc câu chữ.', [], 'red')];
      if (k === 'bug') return [req, ask, f('database', 'server', 'lỗi', 'Database báo một lỗi server không lường trước.', [], 'red'), f('server', 'client', '500', 'Ghi đầy đủ vào log, trả 500 với câu chung chung. Không lộ tên bảng.', [], 'red')];
      return [req, ask, f('database', 'server', 'ok', 'Database ghi được đơn.', [], 'court'), f('server', 'client', '201', '201: đã tạo. App hiện mã đơn cho khách.', [], 'court')];
    }
    case 'screen': {
      if (k === 'many')
        return ['booking', 'court', 'payment', 'players'].flatMap((x, n) => [
          f('client', 'server', `GET ${x}`, `Vòng ${n + 1}: app phải đợi vòng trước mới biết gọi tiếp.`),
          f('server', 'client', x, n === 3 ? 'Sau 4 vòng màn hình mới đủ. Mỗi vòng tốn một lượt đi về trên mạng.' : `Trả ${x}.`, [], n === 3 ? 'mark' : 'court'),
        ]);
      if (k === 'one') return [f('client', 'server', 'GET /screens/…', 'Một request cho cả màn hình.'), f('server', 'database', 'IN (…)', 'Server gom ở gần database, lấy người chơi bằng một câu.'), f('server', 'client', 'đủ màn hình', '1 vòng thay cho 4. Chỉ trả đúng field màn này vẽ.', [], 'court')];
      if (k === 'scan')
        return [
          f('gateway', 'server', 'GET /confirm', 'Bộ lọc mail tự mở link trong thư để tìm trang lừa đảo.', ['booking 42', 'PENDING']),
          f('server', 'database', 'UPDATE', 'Server lại đổi trạng thái ngay trong GET.', ['booking 42', 'PENDING']),
          f('server', 'gateway', '200', 'Đơn thành "đã xác nhận" khi chủ sân còn chưa đọc mail.', ['booking 42', 'CONFIRMED'], 'red'),
        ];
      return [
        f('gateway', 'server', 'GET /confirm', 'Bộ lọc mail mở link. GET chỉ đọc.', ['booking 42', 'PENDING']),
        f('server', 'gateway', 'trang + nút', 'Trả trang có nút Xác nhận, không ghi gì.', ['booking 42', 'PENDING'], 'court'),
        f('client', 'server', 'POST /confirm', 'Chủ sân bấm nút: lần bấm thật gửi bằng POST.', ['booking 42', 'PENDING']),
        f('server', 'database', 'UPDATE', 'Chỉ đổi từ PENDING sang CONFIRMED.', ['booking 42', 'CONFIRMED'], 'court'),
      ];
    }
    case 'page': {
      const list = ['đơn chờ', 'A B C D E F'];
      const gone = ['đơn chờ', 'B C D E F'];
      if (k === 'offset')
        return [
          f('client', 'server', 'OFFSET 0', 'Job đọc trang 1, mỗi trang 3 đơn.', list),
          f('server', 'client', 'A B C', 'Trang 1 là A, B, C.', list, 'court'),
          f('server', 'database', 'A rời hàng', 'A được duyệt và rời danh sách. Mọi đơn dồn lên một ô.', gone, 'mark'),
          f('client', 'server', 'OFFSET 3', 'Job bỏ qua 3 dòng đầu.', gone),
          f('server', 'client', 'E F', 'D không nằm trang nào. Đơn chờ "biến mất" mà không ai xoá.', gone, 'red'),
        ];
      return [
        f('client', 'server', 'trang 1', 'Job đọc trang 1, mỗi trang 3 đơn.', list),
        f('server', 'client', 'A B C', 'Server trả kèm cursor trỏ vào dòng C.', list, 'court'),
        f('server', 'database', 'A rời hàng', 'A được duyệt và rời danh sách.', gone, 'mark'),
        f('client', 'server', 'sau C', 'Job hỏi các dòng đứng sau C, không đếm số dòng.', gone),
        f('server', 'client', 'D E F', 'Đủ D, E, F. Mốc là giá trị của dòng nên không trôi.', gone, 'court'),
      ];
    }
    case 'version': {
      const req = f('old', 'server', 'GET /venue', 'App cũ trên điện thoại khách vẫn gọi API.', ['hợp đồng', 'hours: chữ']);
      const check = (t: string, row: string, tone: Tone) => f('contract', 'server', 'CI so file', t, ['hợp đồng', row], tone);
      if (k === 'add') return [check('CI so hợp đồng mới với nhánh chính: chỉ thêm field.', 'hours, + openMin', 'court'), req, f('server', 'old', 'hours + openMin', 'App cũ chỉ đọc field nó biết, bỏ qua field mới. Không hỏng.', ['hợp đồng', 'hours, + openMin'], 'court')];
      if (k === 'rename') return [check('CI báo thay đổi phá vỡ: `hours` từ chữ thành object. Giả sử ai đó vẫn merge.', 'hours: object', 'red'), req, f('server', 'old', 'hours: {…}', 'App cũ đang chờ chữ, nhận object và trắng màn hình.', ['hợp đồng', 'hours: object'], 'red')];
      return [check('Thêm `hoursV2` cạnh `hours`, không đổi field cũ.', 'hours, + hoursV2', 'court'), req, f('server', 'old', 'cả hai', 'App cũ đọc `hours` như trước.', ['hợp đồng', 'hours, + hoursV2'], 'court'), f('client', 'server', 'GET /venue', 'App mới gọi cùng API.'), f('server', 'client', 'hoursV2', 'App mới đọc field mới. Khi không còn key nào đọc `hours` thì mới xoá.', ['hợp đồng', 'hours, + hoursV2'], 'court')];
    }
    case 'webhook': {
      const seen = (x: string) => ['sự kiện đã xử lý', x];
      const hook = f('gateway', 'server', 'evt_9 "đã trả"', k === 'fake' ? 'Người lạ gọi URL webhook và tự xưng là cổng thanh toán.' : k === 'old' ? 'Ai đó chép một request cũ rồi gửi lại hôm sau.' : 'Cổng gửi sự kiện, ký bằng khoá bí mật.', seen('chưa có'), k === 'fake' ? 'red' : 'ink');
      if (k === 'fake') return [hook, f('server', 'gateway', '401', 'Tính lại HMAC không khớp: từ chối, không đụng dữ liệu.', seen('chưa có'), 'red')];
      if (k === 'old') return [hook, f('server', 'gateway', 'từ chối', 'Chữ ký đúng nhưng timestamp lệch quá 5 phút: từ chối.', seen('chưa có'), 'red')];
      const done = [hook, f('server', 'database', 'ghi đơn', 'Chữ ký đúng, giờ đúng: đánh dấu đơn đã trả.', seen('chưa có')), f('server', 'table', 'nhớ evt_9', 'Xử lý xong mới ghi ID sự kiện.', seen('evt_9'), 'court'), f('server', 'gateway', '200', 'Trả 2xx nhanh.', seen('evt_9'), 'court')];
      if (k === 'good') return done;
      return [...done, f('gateway', 'server', 'evt_9 lại', 'Cổng gửi lại cùng sự kiện, giữ nguyên ID.', seen('evt_9')), f('server', 'gateway', '200', 'ID đã xử lý: trả 200 và không làm gì.', seen('evt_9'), 'court')];
    }
    case 'graphql': {
      const q = f('client', 'server', 'query 20 đơn', 'Một truy vấn GraphQL: đơn, kèm sân của từng đơn.', ['số câu SQL', '0']);
      if (k === 'n1') return [q, f('server', 'database', 'lấy 20 đơn', 'Một câu lấy danh sách đơn.', ['số câu SQL', '1']), f('server', 'database', 'sân của đơn 1', 'Resolver chạy một lần cho mỗi đơn.', ['số câu SQL', '2']), f('server', 'database', '… đơn 20', 'Hai mươi đơn, hai mươi câu hỏi sân.', ['số câu SQL', '21'], 'red'), f('server', 'client', 'data', 'Màn hình đúng nhưng tốn 21 câu SQL.', ['số câu SQL', '21'], 'mark')];
      if (k === 'loader') return [q, f('server', 'database', 'lấy 20 đơn', 'Một câu lấy danh sách đơn.', ['số câu SQL', '1']), f('server', 'database', 'id IN (…)', 'Loader đợi các resolver cùng tầng nói xong rồi hỏi một lần.', ['số câu SQL', '2'], 'court'), f('server', 'client', 'data', 'Cùng kết quả với 2 câu. Mỗi request dùng loader mới.', ['số câu SQL', '2'], 'court')];
      return [q, f('server', 'database', 'lấy sân', 'Sân của một đơn nằm ở nơi khác và đang lỗi.', ['court', 'lỗi'], 'red'), f('server', 'server', 'court!', '`court` khai báo không được null, nên null chuyển lên cả đơn, rồi lên danh sách.', ['court', 'null → đơn → data'], 'red'), f('server', 'client', 'data: null', 'HTTP vẫn 200. Màn "Đơn của tôi" trắng, phải đếm mảng `errors` mới thấy.', ['court', 'errors: 1'], 'red')];
    }
    case 'idem': {
      if (k === 'none')
        return [
          f('client', 'server', 'POST trả cọc', 'Khách bấm trả cọc 100.000đ.', ['đã trừ', '0đ']),
          f('server', 'gateway', 'trừ tiền', 'Cổng trừ tiền.', ['đã trừ', '100.000đ']),
          f('server', 'client', 'mất mạng', 'Response mất giữa đường. App không biết đã trừ chưa.', ['đã trừ', '100.000đ'], 'red'),
          f('client', 'server', 'POST lại', 'App gửi lại.', ['đã trừ', '100.000đ']),
          f('server', 'gateway', 'trừ tiền', 'Server tưởng việc mới: trừ lần hai.', ['đã trừ', '200.000đ'], 'red'),
        ];
      const first = [
        f('client', 'server', 'key K1', 'Khách bấm trả cọc 100.000đ. App tạo khoá K1 cho ý định này.', ['khoá', 'trống']),
        f('server', 'table', 'INSERT K1', 'Giữ chỗ khoá trước, commit, rồi mới làm.', ['khoá', 'K1 đang làm']),
        f('server', 'gateway', 'trừ tiền', 'Cổng trừ 100.000đ.', ['khoá', 'K1 đang làm']),
        f('server', 'table', 'lưu kết quả', 'Lưu kết quả cùng khoá.', ['khoá', 'K1 xong: 201'], 'court'),
        f('server', 'client', 'mất mạng', 'Response mất giữa đường.', ['khoá', 'K1 xong: 201'], 'red'),
      ];
      if (k === 'key') return [...first, f('client', 'server', 'key K1 lại', 'App gửi lại cùng khoá K1.', ['khoá', 'K1 xong: 201']), f('server', 'client', '201 đã lưu', 'Trả đúng kết quả cũ. Khách chỉ bị trừ một lần.', ['khoá', 'K1 xong: 201'], 'court')];
      return [...first, f('client', 'server', 'K1, 150.000đ', 'App dùng lại K1 cho số tiền khác.', ['khoá', 'K1 xong: 201']), f('server', 'client', '422', 'Dấu vân tay (hash các field) không khớp: từ chối, không trừ gì.', ['khoá', 'K1 xong: 201'], 'red')];
    }
    case 'guard': {
      const order = (x: string) => ['đơn 42', x];
      if (k === 'ifcode')
        return [
          f('client', 'server', 'hoàn tiền', 'Admin bấm hoàn tiền.', order('paid, v7')),
          f('old', 'server', 'hoàn tiền', 'Cùng lúc, một job cũng hoàn đơn này.', order('paid, v7')),
          f('server', 'database', 'đọc: paid?', 'Cả hai luồng đều đọc thấy "đã trả".', order('paid, v7'), 'mark'),
          f('server', 'gateway', 'hoàn 1', 'Luồng một gọi hoàn.', order('refunded, v8')),
          f('server', 'gateway', 'hoàn 2', 'Luồng hai cũng đã qua câu `if`: đơn bị hoàn hai lần.', order('refunded, v9'), 'red'),
        ];
      if (k === 'where')
        return [
          f('client', 'server', 'hoàn tiền', 'Admin bấm hoàn tiền.', order('paid, v7')),
          f('old', 'server', 'hoàn tiền', 'Cùng lúc, một job cũng hoàn đơn này.', order('paid, v7')),
          f('server', 'database', 'WHERE v=7', 'Luồng một: UPDATE ... WHERE status=paid AND version=7. Sửa 1 dòng.', order('refunded, v8'), 'court'),
          f('server', 'database', 'WHERE v=7', 'Luồng hai chạy cùng câu: sửa 0 dòng, nên dừng.', order('refunded, v8'), 'mark'),
          f('server', 'gateway', 'hoàn 1 lần', 'Chỉ luồng được 1 dòng mới gọi hoàn.', order('refunded, v8'), 'court'),
        ];
      if (k === 'fence')
        return [
          f('server', 'table', 'A nhận 33', 'Worker A nhận lease, token 33.', ['lease', 'A, token 33']),
          f('server', 'table', 'B nhận 34', 'A đứng hình quá hạn. Worker B nhận lease, token 34.', ['lease', 'B, token 34'], 'mark'),
          f('server', 'database', 'B ghi 34', 'B ghi hoá đơn kèm token 34.', ['token đã thấy', '34'], 'court'),
          f('server', 'database', 'A ghi 33', 'A tỉnh lại, tưởng mình còn giữ lease và ghi muộn.', ['token đã thấy', '34']),
          f('database', 'server', 'từ chối', 'Nơi ghi thấy 33 nhỏ hơn 34 nên từ chối. Lease hết hạn không dừng được ai.', ['token đã thấy', '34'], 'red'),
        ];
      return [
        f('client', 'server', 'trả 08:57', 'Khách chuyển tiền lúc 08:57, hạn là 09:00.', order('PENDING')),
        f('server', 'database', 'job 09:00', 'Hẹn giờ hết hạn chạy: huỷ đơn nếu còn PENDING.', order('CANCELLED'), 'mark'),
        f('gateway', 'server', 'webhook 09:03', 'Ngân hàng báo về muộn.', order('CANCELLED')),
        f('server', 'database', 'WHERE PENDING', 'Câu có điều kiện sửa 0 dòng: không đè trạng thái.', order('CANCELLED'), 'red'),
        f('server', 'gateway', 'hoàn tiền', 'Đọc lại rồi bù. Đặt hẹn huỷ sau hạn một khoảng ân hạn để ít đua hơn.', order('đang hoàn'), 'court'),
      ];
    }
    case 'durable': {
      if (k === 'none')
        return [
          f('server', 'database', 'giữ chỗ', 'Job bước 1: giữ sân.', ['bước', '(không ghi)']),
          f('server', 'gateway', 'thu tiền', 'Bước 2: thu tiền.', ['bước', '(không ghi)']),
          f('server', 'server', 'deploy!', 'Deploy đúng lúc này, process chết.', ['bước', '(không ghi)'], 'red'),
          f('server', 'database', 'giữ chỗ', 'Job được giao lại, chạy từ đầu vì không biết đã tới đâu.', ['bước', '(không ghi)']),
          f('server', 'gateway', 'thu tiền', 'Khách bị thu lần hai.', ['bước', '(không ghi)'], 'red'),
        ];
      return [
        f('server', 'database', 'giữ chỗ', 'Bước 1: giữ sân, ghi `done`.', ['bước', 'giữ: done'], 'court'),
        f('server', 'table', 'thu: started', 'Ghi `started` trước khi gọi đối tác.', ['bước', 'thu: started']),
        f('server', 'gateway', 'thu run-88', 'Thu tiền với khoá cố định run-88:charge.', ['bước', 'thu: started']),
        f('server', 'server', 'deploy!', 'Process chết trước khi ghi kết quả.', ['bước', 'thu: started'], 'red'),
        f('server', 'gateway', 'đã thu chưa?', 'Chạy lại: bước `done` bỏ qua, gặp `started` thì hỏi đối tác trước.', ['bước', 'thu: started'], 'mark'),
        f('gateway', 'server', 'đã thu', 'Đối tác giữ sự thật: đã thu rồi.', ['bước', 'thu: done'], 'court'),
        f('server', 'database', 'chốt đơn', 'Đi tiếp bước sau. Khách chỉ bị thu một lần.', ['bước', 'chốt: done'], 'court'),
      ];
    }
  }
}

export const apiSettled = (s: ApiState) => s.i >= frames(s).length;
export const apiStep = (s: ApiState): ApiState => (apiSettled(s) ? s : { ...s, i: s.i + 1 });
