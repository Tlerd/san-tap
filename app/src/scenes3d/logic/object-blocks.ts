/** Một ý hướng đối tượng là một cách lắp các khối: bên gọi, ổ cắm (interface) và các mô-đun. */
export type Mode =
  | 'encapsulation' | 'polymorphism' | 'composition' | 'solid' | 'strategy' | 'state' | 'adapter' | 'decorator' | 'factory'
  | 'observer' | 'command' | 'composite' | 'chain' | 'smell' | 'coupling' | 'domain' | 'tdd';
export type State = { mode: Mode; pick: number; on: boolean };
export type Tone = 'plain' | 'court' | 'red' | 'mark';
export type Block = 'caller' | 'port' | 'mod0' | 'mod1' | 'mod2' | 'data' | 'cage' | 'gate0' | 'gate1' | 'adapter' | 'factory';
export type Wire = 'call' | 'to0' | 'to1' | 'to2' | 'make' | 'bypass';
export type Frame = {
  /** Khối nào có mặt và chữ trên nó. Chuỗi rỗng: hiện khối, không gắn chữ. */
  blocks: Partial<Record<Block, string | [string, Tone]>>;
  /** Dây nào được nối, và dây nào đang có tín hiệu. */
  cables: Wire[];
  wires: Wire[];
  /** Mô-đun đang được gọi tới, nhấc lên. */
  lift?: number[];
  text: string;
  tone: 'court' | 'red' | 'mark';
  counters?: { label: string; value: string }[];
};
type Def = { label: string; choose: string; picks: string[]; toggle?: string; onByDefault?: boolean; frame: (pick: number, on: boolean) => Frame };

const TO = (i: number) => `to${i}` as Wire;
const ALL: Wire[] = ['call', 'to0', 'to1', 'to2'];
const money = (x: number) => `${x.toLocaleString('vi-VN')} đ`;

export const MODES: Record<Mode, Def> = {
  encapsulation: {
    label: 'Đóng gói',
    choose: 'Đoạn code bên ngoài làm gì',
    picks: ['Confirm đơn chờ', 'Confirm đơn đã hủy', 'Gán thẳng Status'],
    toggle: 'Giấu field (đóng gói)',
    onByDefault: true,
    frame: (p, on) => {
      const status = p === 0 || (p === 2 && !on) ? 'CONFIRMED' : 'CANCELLED';
      const broken = p === 2 && !on;
      return {
        blocks: { caller: 'Code bên ngoài', port: p === 2 ? 'Method (bị đi vòng)' : 'Confirm()', mod1: 'Booking', data: [`Status: ${status}`, broken ? 'red' : 'plain'], ...(on ? { cage: '' } : {}) },
        cables: p === 2 ? ['call', 'to1', 'bypass'] : ['call', 'to1'],
        wires: p === 2 ? (on ? [] : ['bypass']) : p === 1 ? ['call'] : ['call', 'to1'],
        lift: p === 0 ? [1] : [],
        text: [
          'Method kiểm luật rồi mới đổi: PENDING sang CONFIRMED.',
          'Method từ chối: đơn đã hủy không quay lại. Status vẫn là CANCELLED.',
          on ? 'Field viết thường: package khác gán vào là không biên dịch được. Code cùng package thì vẫn gán được.' : 'Field công khai: đơn đã hủy "sống lại", không method nào kịp chặn.',
        ][p],
        tone: broken ? 'red' : p === 1 ? 'mark' : 'court',
      };
    },
  },
  polymorphism: {
    label: 'Đa hình',
    choose: 'Cắm gói giá nào vào r',
    picks: ['Flat', 'Peak', 'Member'],
    frame: (p) => {
      const price = [160000, 240000, 144000][p];
      return {
        blocks: { caller: 'quote: r.Price(2)', port: 'interface Rule', mod0: 'Flat', mod1: 'Peak', mod2: 'Member' },
        cables: ALL,
        wires: ['call', TO(p)],
        lift: [p],
        text: `Vẫn một dòng r.Price(2), nhưng ${['Flat', 'Peak', 'Member'][p]} đang cắm nên ra ${money(price)}. quote không sửa dòng nào.`,
        tone: 'court',
        counters: [{ label: 'Kết quả', value: money(price) }],
      };
    },
  },
  composition: {
    label: 'Kế thừa và ghép',
    choose: 'Cách tạo kênh nhắc lịch VIP',
    picks: ['Lớp cha chạy', 'Con ghi đè run()', 'Ghép: truyền bước'],
    frame: (p) => ({
      blocks: {
        caller: p === 1 ? 'VIP.run() chép tay' : 'run(): trình tự',
        port: p === 1 ? '' : 'Bước truyền vào',
        gate0: ['Bỏ đơn đã tắt tin', p === 1 ? 'red' : 'plain'],
        mod0: 'Soạn tin VIP',
        mod1: 'Gửi tin',
      },
      cables: ['call', 'to1', 'to0', 'bypass'],
      wires: p === 1 ? ['bypass'] : p === 0 ? ['call', 'to1'] : ['call', 'to1', 'to0'],
      lift: p === 2 ? [0, 1] : [1],
      text: [
        'run() của lớp cha đi qua bước mới: khách đã tắt tin không bị nhắc.',
        'Lớp con giữ bản chép của run() cũ, nên đi vòng qua bước mới. Khách đã tắt tin vẫn nhận.',
        'Trình tự chỉ nằm ở một hàm. Muốn VIP thì truyền bước soạn tin khác, không bỏ được bước lọc.',
      ][p],
      tone: p === 1 ? 'red' : 'court',
    }),
  },
  solid: {
    label: 'SOLID',
    choose: 'Yêu cầu mới',
    picks: ['Báo tin qua Zalo', 'Đổi luật giá', 'Đổi database'],
    toggle: 'Đã tách: giá, lưu, báo tin',
    onByDefault: true,
    frame: (p, on) => {
      if (!on)
        return {
          blocks: { caller: 'API đặt sân', port: 'Book', mod1: ['Giá + SQL + SMS', 'red'] },
          cables: ['call', 'to1'],
          wires: ['call', 'to1'],
          lift: [1],
          text: 'Mọi thứ nằm trong một hàm. Đổi việc nào cũng phải mở cả khối, hai việc kia có thể hỏng lây.',
          tone: 'red',
          counters: [{ label: 'Việc nằm trong chỗ phải sửa', value: '3' }],
        };
      const at = [2, 0, 1][p];
      return {
        blocks: {
          caller: 'API đặt sân',
          port: 'Book: xếp thứ tự',
          mod0: ['Price', at === 0 ? 'mark' : 'plain'],
          mod1: [p === 2 ? 'Store mới' : 'Store', at === 1 ? 'mark' : 'plain'],
          mod2: [p === 0 ? 'ZaloNotifier mới' : 'Notifier', at === 2 ? 'mark' : 'plain'],
        },
        cables: ALL,
        wires: ALL,
        lift: [at],
        text: [
          'Viết ZaloNotifier rồi đổi chỗ lắp ở main. Giá và SQL không bị mở ra.',
          'Luật giá có một lý do để đổi và một chỗ để sửa. Lưu và báo tin không bị đụng.',
          'Viết Store mới giữ đúng lời hứa của Save, rồi đổi chỗ lắp. Luật giá không đổi.',
        ][p],
        tone: 'court',
        counters: [{ label: 'Việc nằm trong chỗ phải sửa', value: '1' }],
      };
    },
  },
  strategy: {
    label: 'Strategy',
    choose: 'Mã giá của đơn',
    picks: ['normal', 'peak', 'mã lạ "vip2"'],
    toggle: 'Kiểm ok trước khi gọi',
    onByDefault: true,
    frame: (p, on) => ({
      blocks: { caller: 'Tính giá đơn', port: ['map: mã → hàm', p === 2 ? (on ? 'mark' : 'red') : 'plain'], mod0: 'normal', mod1: 'peak', mod2: 'holiday' },
      cables: ALL,
      wires: p === 2 ? ['call'] : ['call', TO(p)],
      lift: p === 2 ? [] : [p],
      text:
        p === 2
          ? on
            ? 'Không có mã này trong map, ok là false, hàm trả lỗi rõ ràng.'
            : 'Map trả nil cho mã lạ, gọi hàm nil thì panic.'
          : `Map chọn đúng một công thức. Thêm giá mới là thêm một hàm và một dòng trong map.`,
      tone: p === 2 ? (on ? 'mark' : 'red') : 'court',
    }),
  },
  state: {
    label: 'State',
    choose: 'Hành động',
    picks: ['confirm', 'cancel', 'expire'],
    toggle: 'Đơn đã CONFIRMED (tắt là PENDING)',
    frame: (p, on) => {
      const from = on ? 'CONFIRMED' : 'PENDING';
      const ok = !on || p === 1;
      return {
        blocks: { caller: ['confirm', 'cancel', 'expire'][p] + '()', port: [`Đang: ${from}`, ok ? 'plain' : 'red'], mod0: 'CONFIRMED', mod1: 'CANCELLED', mod2: 'EXPIRED' },
        cables: ALL,
        wires: ok ? ['call', TO(p)] : ['call'],
        lift: ok ? [p] : [],
        text: ok ? `Ô (${from}, ${['confirm', 'cancel', 'expire'][p]}) có trong bảng, nên đơn đổi trạng thái.` : `Ô (${from}, ${['confirm', 'cancel', 'expire'][p]}) trống, nghĩa là cấm. Đơn giữ nguyên ${from}.`,
        tone: ok ? 'court' : 'red',
      };
    },
  },
  adapter: {
    label: 'Adapter',
    choose: 'Nhà cung cấp trả về',
    picks: ['Gửi được', 'Mã lỗi "server bận"'],
    toggle: 'Có Adapter ở giữa',
    onByDefault: true,
    frame: (p, on) => ({
      blocks: { caller: 'App: gửi mã', port: 'interface Sender', ...(on ? { adapter: 'Adapter' } : {}), mod1: ['SDK: Msisdn, mã số', on ? 'plain' : 'red'] },
      cables: ['call', 'to1'],
      wires: on ? ['call', 'to1'] : ['call'],
      lift: on ? [1] : [],
      text: !on
        ? 'SDK không có method mà Sender đòi, nên không cắm thẳng được. App sẽ phải học ngôn ngữ của nhà cung cấp.'
        : p === 0
          ? 'Adapter đổi 090… thành 8490… rồi gọi SDK. App chỉ thấy "được".'
          : 'Adapter dịch mã số thành lỗi của app, loại "thử lại được".',
      tone: on ? 'court' : 'red',
    }),
  },
  decorator: {
    label: 'Decorator',
    choose: 'Thứ tự bọc (gửi lỗi 2 lần rồi được)',
    picks: ['log(retry(x))', 'retry(log(x))'],
    frame: (p) => ({
      blocks: { caller: 'App: gửi mã', port: 'interface Sender', gate0: p ? 'retry' : 'log', gate1: p ? 'log' : 'retry', mod1: 'Adapter SMS' },
      cables: ['call', 'to1'],
      wires: ['call', 'to1'],
      lift: [1],
      text: p ? 'Log nằm trong retry nên ghi mỗi lần gọi: 3 dòng, hai lỗi và một thành công.' : 'Log nằm ngoài retry nên chỉ thấy kết quả cuối: 1 dòng "được".',
      tone: 'court',
      counters: [{ label: 'Lần gọi nhà cung cấp', value: '3' }, { label: 'Dòng log', value: p ? '3' : '1' }],
    }),
  },
  factory: {
    label: 'Factory và DI',
    choose: 'Cấu hình môi trường',
    picks: ['dev', 'test', 'production', 'gõ nhầm "prod"'],
    frame: (p) => {
      const at = p === 3 ? -1 : [0, 2, 1][p];
      return {
        blocks: { caller: 'Code đặt sân', port: 'Sender', factory: ['NewSender(cfg)', p === 3 ? 'red' : 'plain'], mod0: 'Chỉ ghi log', mod1: 'SMS thật', mod2: 'Bản giả' },
        cables: [...ALL, 'make'],
        wires: at < 0 ? ['make'] : ['make', 'call', TO(at)],
        lift: at < 0 ? [] : [at],
        text:
          at < 0
            ? 'Giá trị lạ thì factory trả lỗi và app không khởi động. Nó không tự rơi về bản thật hay bản giả.'
            : `Factory chọn một chỗ duy nhất, rồi truyền vào. Code đặt sân không biết đang dùng ${['bản ghi log', 'bản giả', 'SMS thật'][p]}.`,
        tone: at < 0 ? 'red' : 'court',
      };
    },
  },
  observer: {
    label: 'Observer',
    choose: 'Tình huống',
    picks: ['Cả ba đang nghe', 'Thống kê hủy đăng ký', '"Gửi tin" bị panic'],
    toggle: 'Bọc recover quanh từng người nghe',
    onByDefault: true,
    frame: (p, on) => {
      const heard = p === 1 ? [0, 1] : p === 2 ? (on ? [1, 2] : []) : [0, 1, 2];
      return {
        blocks: {
          caller: 'Confirm booking',
          port: 'Hub: Publish',
          mod0: ['Gửi tin', p === 2 ? 'red' : 'plain'],
          mod1: 'Làm mới kèo',
          mod2: [p === 1 ? 'Thống kê (đã hủy)' : 'Thống kê', 'plain'],
        },
        cables: p === 1 ? ['call', 'to0', 'to1'] : ALL,
        wires: ['call', ...(p === 2 && !on ? (['to0'] as Wire[]) : heard.map(TO))],
        lift: heard,
        text: [
          'Bên phát chỉ gọi Publish. Ai đăng ký thì nhận, thêm người nghe không sửa Confirm.',
          'Đã gọi hàm unsubscribe, nên hub không còn giữ và không gọi nữa.',
          on ? 'Người nghe đầu hỏng nhưng recover giữ lại, hai người sau vẫn được gọi.' : 'Người nghe đầu panic, những người sau không được gọi.',
        ][p],
        tone: p === 2 ? (on ? 'mark' : 'red') : 'court',
      };
    },
  },
  command: {
    label: 'Command',
    choose: 'Đã làm: đổi giá, rồi khóa sân',
    picks: ['Vừa Do xong', 'Undo một lần', 'Undo bị lỗi'],
    frame: (p) => ({
      blocks: {
        caller: 'Chủ sân',
        port: [p === 1 ? 'Lịch sử: đổi giá' : 'Lịch sử: đổi giá, khóa sân', p === 2 ? 'red' : 'plain'],
        mod0: 'Lệnh đổi giá',
        mod1: [p === 1 ? 'Khóa sân: đã hoàn tác' : 'Lệnh khóa sân', p === 2 ? 'red' : 'plain'],
      },
      cables: ['call', 'to0', 'to1'],
      wires: p === 0 ? ['call', 'to0', 'to1'] : ['call', 'to1'],
      lift: p === 0 ? [0, 1] : [1],
      text: [
        'Mỗi thao tác là một vật có Do và Undo, chạy xong thì xếp vào ngăn xếp.',
        'Việc làm sau được hoàn tác trước: khóa sân được gỡ, giá mới còn nguyên.',
        'Undo lỗi thì lệnh ở lại trên đỉnh ngăn xếp để còn thử lại.',
      ][p],
      tone: p === 2 ? 'red' : 'court',
    }),
  },
  composite: {
    label: 'Composite',
    choose: 'Tình huống',
    picks: ['Tính giá cả gói', 'Gói chứa chính nó'],
    toggle: 'Chặn vòng lặp khi thêm con',
    onByDefault: true,
    frame: (p, on) => ({
      blocks: {
        caller: 'Hỏi giá: Price()',
        port: ['Gói giải nội bộ −10%', p === 1 ? (on ? 'mark' : 'red') : 'plain'],
        mod0: 'Sân: 160.000',
        mod1: 'Nước: 40.000',
        mod2: 'Gói con: 100.000',
      },
      cables: ALL,
      wires: p === 0 ? ALL : on ? ['call'] : ['call', 'to2'],
      lift: p === 0 ? [0, 1, 2] : [2],
      text:
        p === 0
          ? 'Lá trả giá của nó, gói cộng các con rồi giảm 10%. Bên hỏi chỉ gọi Price().'
          : on
            ? 'Thêm gói cha vào gói con bị từ chối ngay lúc thêm.'
            : 'Gói con chứa lại gói cha: Price() gọi mãi, tràn stack và chương trình sập.',
      tone: p === 0 ? 'court' : on ? 'mark' : 'red',
      counters: p === 0 ? [{ label: 'Giá gói', value: money(270000) }] : undefined,
    }),
  },
  chain: {
    label: 'Chuỗi chốt',
    choose: 'Request của ai',
    picks: ['Đúng người, đúng vai', 'Chưa đăng nhập', 'Sai vai trò'],
    frame: (p) => ({
      blocks: {
        caller: 'Request đặt sân',
        port: 'Router',
        gate0: ['Đăng nhập?', p === 1 ? 'red' : 'court'],
        gate1: ['Đúng vai?', p === 2 ? 'red' : p === 1 ? 'plain' : 'court'],
        mod1: 'createBooking',
      },
      cables: ['call', 'to1'],
      wires: p === 0 ? ['call', 'to1'] : ['call'],
      lift: p === 0 ? [1] : [],
      text: ['Qua cả hai chốt, request mới tới createBooking.', 'Chốt đầu trả 401 và dừng. Các chốt sau không chạy.', 'Qua đăng nhập nhưng chốt vai trò trả 403 và dừng.'][p],
      tone: p === 0 ? 'court' : 'red',
    }),
  },
  smell: {
    label: 'Code smell',
    choose: 'Yêu cầu đang chờ',
    picks: ['Trả bằng ví', 'Đổi luật phí giữ chỗ', 'Báo qua Zalo'],
    toggle: 'Tách theo lý do đổi',
    frame: (p, on) => {
      const touched = on ? [p] : p === 0 ? [2] : [0, 1, 2];
      const names = on ? ['Cách nhận tiền', 'Luật phí', 'Báo tin'] : ['Nhánh tiền mặt', 'Nhánh chuyển khoản', p === 0 ? 'Nhánh ví mới' : 'Nhánh thẻ'];
      const mod = (i: number): [string, Tone] => [names[i], touched.includes(i) ? (on || p === 0 ? 'mark' : 'red') : 'plain'];
      return {
        blocks: { caller: 'Thu tiền', port: on ? 'checkout: ghép' : 'Một hàm dài', mod0: mod(0), mod1: mod(1), mod2: mod(2) },
        cables: ALL,
        wires: ['call', ...touched.map(TO)],
        lift: touched,
        text: on
          ? 'Mỗi lý do đổi có chỗ riêng, yêu cầu này chỉ sửa một chỗ.'
          : p === 0
            ? 'Thêm một nhánh là xong: yêu cầu này đổi đúng chỗ code đang chia.'
            : 'Phải sửa cả ba nhánh. Lý do đổi này đang bị nhốt trong chỗ của lý do khác.',
        tone: on || p === 0 ? 'court' : 'red',
        counters: [{ label: 'Chỗ phải sửa', value: `${touched.length}` }],
      };
    },
  },
  coupling: {
    label: 'Coupling',
    choose: 'Sửa gì trong hàm báo giá',
    picks: ['Tên hoặc tham số', 'Dạng chuỗi giá', 'Đơn vị tiền'],
    frame: (p) => ({
      blocks: {
        caller: 'Bạn sửa',
        port: ['Hàm báo giá', 'mark'],
        mod0: ['Báo cáo (đọc chuỗi)', p === 2 ? 'mark' : 'red'],
        mod1: ['Trang giá', p === 0 ? 'red' : 'mark'],
        mod2: ['Nhắc lịch', p === 0 ? 'red' : 'mark'],
      },
      cables: ALL,
      wires: ALL,
      lift: p === 0 ? [0, 1, 2] : p === 1 ? [0] : [],
      text: [
        'Ba bên gọi đều không biên dịch được nữa. Trình biên dịch chỉ ra từng chỗ.',
        'Chỉ bên đọc chuỗi phải sửa. Hai bên kia chỉ hiện ra, nhưng vẫn phải chạy lại.',
        'Không file nào lỗi biên dịch mà kết quả đổi hết. Chỉ test hoặc khách mới thấy.',
      ][p],
      tone: p === 2 ? 'red' : 'mark',
      counters: [{ label: 'Phải sửa code', value: `${[3, 1, 0][p]}` }, { label: 'Phải chạy lại', value: '3' }],
    }),
  },
  domain: {
    label: 'Đặt luật ở đâu',
    choose: 'Giảm giá một đơn đã trả tiền',
    picks: ['Từ màn hình khách', 'Từ màn hình admin'],
    toggle: 'Luật nằm trong Booking',
    frame: (p, on) =>
      on
        ? {
            blocks: { caller: p ? 'Admin' : 'Khách', port: 'b.Discount(30)', mod1: 'Booking', data: 'Đã trả tiền' },
            cables: ['call', 'to1'],
            wires: ['call', 'to1'],
            lift: [1],
            text: 'Đường nào cũng phải qua method của Booking, nên cả hai đều bị từ chối.',
            tone: 'court',
          }
        : {
            blocks: { caller: p ? 'Admin' : 'Khách', port: 'Chọn thủ tục', mod0: 'Script khách: có kiểm', mod2: ['Script admin: quên kiểm', 'red'] },
            cables: ['call', 'to0', 'to2'],
            wires: ['call', TO(p ? 2 : 0)],
            lift: [p ? 2 : 0],
            text: p ? 'Thủ tục của admin chép thiếu luật: đơn đã trả tiền bị giảm 30%.' : 'Thủ tục của khách có kiểm nên từ chối. Luật này đang phải chép ở từng nơi.',
            tone: p ? 'red' : 'mark',
          },
  },
  tdd: {
    label: 'Test và đồng hồ',
    choose: 'Bạn chạy test lúc',
    picks: ['10 giờ sáng', '19 giờ tối'],
    toggle: 'Tiêm đồng hồ giả',
    frame: (p, on) => ({
      blocks: {
        caller: ['Test luật hủy', !on && p ? 'red' : 'court'],
        port: 'interface Clock',
        mod0: 'Đồng hồ giả: 10:00',
        mod1: `Đồng hồ máy: ${p ? '19' : '10'}:00`,
      },
      cables: ['call', 'to0', 'to1'],
      wires: ['call', on ? 'to0' : 'to1'],
      lift: [on ? 0 : 1],
      text: on ? 'Đồng hồ giả luôn trả cùng một giờ, nên chạy lúc nào test cũng ra một kết quả.' : p ? 'Test đỏ dù code không đổi: kết quả phụ thuộc giờ bạn bấm chạy.' : 'Test xanh, nhưng chỉ vì bạn chạy vào buổi sáng.',
      tone: on ? 'court' : p ? 'red' : 'mark',
    }),
  },
};

export const MODE_LIST = Object.keys(MODES) as Mode[];

export const fresh = (mode: Mode): State => ({ mode, pick: 0, on: MODES[mode].onByDefault === true });

export function initial(p: Record<string, unknown> = {}): State {
  const s = fresh(MODE_LIST.includes(p.mode as Mode) ? (p.mode as Mode) : 'encapsulation');
  if (typeof p.pick === 'number' && MODES[s.mode].picks[p.pick] !== undefined) s.pick = p.pick;
  if (typeof p.on === 'boolean') s.on = p.on;
  return s;
}

/** Bước trong bài có thể chỉ đặt `mode`, nên pick ngoài phạm vi được đưa về 0. */
export const frameOf = (s: State): Frame => MODES[s.mode].frame(s.pick < MODES[s.mode].picks.length ? s.pick : 0, s.on);
