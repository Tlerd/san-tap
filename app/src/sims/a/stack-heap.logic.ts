// Mô hình đơn giản của stack và heap cho một chương trình Go ngắn.
export type Mode = 'value' | 'pointer';

export function program(mode: Mode): string[] {
  const p = mode === 'pointer';
  return [
    `func newBooking(id int) ${p ? '*' : ''}Booking {`,
    '    b := Booking{ID: id, Price: 100}',
    `    return ${p ? '&' : ''}b`,
    '}',
    'func main() {',
    '    b := newBooking(7)',
    '    slots := make([]int, 2, 3)',
    '    a := append(slots, 19)',
    '    a[0] = 5',
    '    c := append(a, 20)',
    '    prices := map[int]int{}',
    '    prices[19] = 150',
    '    b = newBooking(8)',
    '    slots, a = nil, nil',
    '    runtime.GC()',
    '    fmt.Println(c, prices)',
    '}',
  ];
}

export type Var = { name: string; value: string; ref?: string };
export type Frame = { fn: string; vars: Var[] };
export type Block = { id: string; content: string; state?: 'live' | 'freed' };
export type Snap = { line: number; frames: Frame[]; heap: Block[]; note: string };

export function steps(mode: Mode): Snap[] {
  const p = mode === 'pointer';
  const out: Snap[] = [];
  let frames: Frame[] = [];
  let heap: Block[] = [];
  const snap = (line: number, note: string) =>
    out.push({ line, note, frames: frames.map((f) => ({ fn: f.fn, vars: f.vars.map((v) => ({ ...v })) })), heap: heap.map((h) => ({ ...h })) });
  const set = (name: string, value: string, ref?: string) => {
    const f = frames[frames.length - 1];
    const v = f.vars.find((x) => x.name === name);
    if (v) Object.assign(v, { value, ref });
    else f.vars.push({ name, value, ref });
  };
  const block = (id: string, content: string) => {
    const h = heap.find((x) => x.id === id);
    if (h) h.content = content;
    else heap.push({ id, content });
  };

  const callNewBooking = (id: number, line: number, heapId: string, first: boolean) => {
    snap(line, `main gọi newBooking(${id}). Một frame mới được đặt lên đỉnh stack.`);
    frames.push({ fn: 'newBooking', vars: [{ name: 'id', value: String(id) }] });
    if (p) {
      block(heapId, `Booking{ID:${id}, Price:100}`);
      set('b', `→ ${heapId}`, heapId);
      snap(1, `Địa chỉ của b sẽ còn dùng sau khi hàm trả về, nên b "thoát" (escape) lên heap, ô ${heapId}.`);
    } else {
      set('b', `{ID:${id}, Price:100}`);
      snap(1, 'b không ai giữ địa chỉ, nên nằm ngay trong frame trên stack. Không cần cấp phát heap.');
    }
    snap(2, p ? 'Hàm trả về con trỏ: chỉ địa chỉ được chép. Frame bị gỡ, Booking vẫn sống trên heap.' : 'Hàm trả về giá trị: cả struct được chép sang main. Frame bị gỡ, không để lại rác.');
    frames.pop();
    set('b', p ? `→ ${heapId}` : `{ID:${id}, Price:100}`, p ? heapId : undefined);
    snap(line, first ? (p ? 'main giữ con trỏ b trỏ vào heap.' : 'main có bản sao riêng của b trên stack.') : p ? 'b giờ trỏ sang Booking mới. Booking cũ không còn ai trỏ tới.' : 'Bản sao mới đè lên b cũ ngay trên stack. Không sinh rác.');
  };

  frames = [{ fn: 'main', vars: [] }];
  snap(4, 'main bắt đầu: stack có một frame, heap trống.');
  callNewBooking(7, 5, 'H1', true);

  block('arr1', '[0 0 _] cap 3');
  set('slots', 'len 2, cap 3 → arr1', 'arr1');
  snap(6, 'slots chỉ là tiêu đề (con trỏ, len, cap) trên stack. Mảng thật nằm trên heap vì cuối cùng dữ liệu đi vào fmt.Println.');
  block('arr1', '[0 0 19] cap 3');
  set('a', 'len 3, cap 3 → arr1', 'arr1');
  snap(7, 'append còn chỗ (len 2 < cap 3): ghi 19 vào mảng cũ. a và slots dùng chung một mảng.');
  block('arr1', '[5 0 19] cap 3');
  snap(8, 'Sửa a[0] thì slots[0] cũng thành 5, vì chung mảng.');
  block('arr2', '[5 0 19 20 _ _] cap 6');
  set('c', 'len 4, cap 6 → arr2', 'arr2');
  snap(9, 'Hết chỗ (len 3 = cap 3): append cấp mảng mới arr2, chép dữ liệu sang. c không còn chung với a.');
  block('map', 'map{}');
  set('prices', '→ map', 'map');
  snap(10, 'map nằm trên heap. Biến prices chỉ giữ một con trỏ tới nó.');
  block('map', 'map{19:150}');
  snap(11, 'Ghi vào map là ghi vào heap, biến prices không đổi.');
  callNewBooking(8, 12, 'H2', false);
  set('slots', 'nil');
  set('a', 'nil');
  snap(13, 'Bỏ slots và a: không còn gì trên stack trỏ tới arr1.');

  const live = new Set(frames.flatMap((f) => f.vars.map((v) => v.ref).filter(Boolean)));
  heap = heap.map((h) => ({ ...h, state: live.has(h.id) ? 'live' : undefined }));
  snap(14, 'GC pha đánh dấu (mark): đi từ các biến trên stack, đánh dấu mọi ô còn với tới được.');
  heap = heap.map((h) => ({ ...h, state: h.state === 'live' ? 'live' : 'freed' }));
  const freed = heap.filter((h) => h.state === 'freed').map((h) => h.id);
  snap(14, `GC pha quét (sweep): thu hồi ô không được đánh dấu: ${freed.join(', ')}.`);
  heap = heap.filter((h) => h.state !== 'freed').map((h) => ({ id: h.id, content: h.content }));
  snap(15, p ? 'Trả con trỏ: mỗi Booking là một lần cấp phát heap và là việc thêm cho GC.' : 'Trả giá trị: Booking chưa từng lên heap, GC không phải dọn nó.');
  return out;
}
