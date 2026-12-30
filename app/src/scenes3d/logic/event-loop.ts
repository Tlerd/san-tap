/** Event loop thu nhỏ: stack, Web API, hàng microtask, hàng task và màn hình. Đồng hồ tính bằng ms (số ví dụ). */
export type Scenario = 'order' | 'await' | 'block' | 'push';
export type Opts = { scenario: Scenario; split: boolean; heavy: boolean };
export type Kind = 'script' | 'call' | 'work' | 'task' | 'micro';
export type Item = { id: string; label: string; kind: Kind };
export type Link = 'wait' | 'toTask' | 'toMicro' | 'pickMicro' | 'pickTask' | 'paint';
export type Frame = {
  stack: Item[];
  micro: Item[];
  tasks: Item[];
  apis: Item[];
  log: string[];
  clock: number;
  painted: number;
  /** Số ms cú bấm đã phải chờ, có khi nó đã được chạy. */
  clickWait: number | null;
  links: Link[];
  from: 'micro' | 'task' | 'paint' | null;
  note: string;
};

type Op =
  | { op: 'log'; text: string }
  | { op: 'timer'; name: string; body: Op[] }
  | { op: 'then'; name: string; body: Op[] }
  | { op: 'await'; name: string; body: Op[] }
  | { op: 'call'; name: string; body: Op[] }
  | { op: 'work'; name: string; ms: number };
type Job = Item & { body: Op[]; at: number; click?: boolean };

const log = (text: string): Op => ({ op: 'log', text });
const chunks = (n: number, i = 1): Op[] => [{ op: 'timer', name: `khúc ${i}`, body: [{ op: 'work', name: 'tính 50ms', ms: 50 }, ...(i < n ? chunks(n, i + 1) : [log('Tính xong')])] }];

function program(o: Opts): { script: Op[]; events: Job[] } {
  const events: Job[] = [];
  if (o.scenario === 'order')
    return { events, script: [log('A'), { op: 'timer', name: 'B', body: [log('B')] }, { op: 'then', name: 'C', body: [log('C')] }, log('D')] };
  if (o.scenario === 'await')
    return {
      events,
      script: [log('1'), { op: 'call', name: 'tai()', body: [log('2'), { op: 'await', name: 'phần sau', body: [log('4')] }] }, { op: 'timer', name: 'hẹn giờ', body: [log('5')] }, log('3')],
    };
  if (o.scenario === 'block') {
    events.push({ id: 'click', label: 'click', kind: 'task', at: 10, click: true, body: [log('Đã nhận cú bấm')] });
    return { events, script: [log('Bắt đầu tính'), ...(o.split ? chunks(4) : [{ op: 'work', name: 'tính 200ms', ms: 200 } as Op, log('Tính xong')])] };
  }
  for (let i = 1; i <= 3; i++)
    events.push({
      id: `msg${i}`,
      label: `tin ${i}`,
      kind: 'task',
      at: i * 20,
      body: [{ op: 'work', name: 'xử lý', ms: o.heavy ? 60 : 5 }, { op: 'then', name: `vẽ tin ${i}`, body: [log(`Hiện tin ${i}`)] }],
    });
  return { events, script: [log('Mở kênh SSE')] };
}

export function run(o: Opts): Frame[] {
  const { script, events } = program(o);
  const stack: Item[] = [];
  const micro: Job[] = [];
  const tasks: Job[] = [{ id: 'script', label: 'script', kind: 'script', at: 0, body: script }];
  const apis: Job[] = [...events];
  const out: string[] = [];
  const frames: Frame[] = [];
  let clock = 0;
  let painted = 0;
  let dirty = false;
  let clickWait: number | null = null;
  let seq = 0;
  const strip = (l: Item[]) => l.map(({ id, label, kind }) => ({ id, label, kind }));
  const snap = (note: string, links: Link[] = [], from: Frame['from'] = null) =>
    frames.push({ stack: strip(stack), micro: strip(micro), tasks: strip(tasks), apis: strip(apis), log: [...out], clock, painted, clickWait, links, from, note });
  const deliver = () => {
    const due = apis.filter((j) => j.at <= clock).sort((a, b) => a.at - b.at);
    for (const j of due) {
      apis.splice(apis.indexOf(j), 1);
      tasks.push(j);
      snap(j.click ? `Khách bấm ở ${j.at}ms. Sự kiện click vào hàng task và phải chờ stack trống.` : `${cap(j.label)} tới lượt ở phía trình duyệt: nó vào hàng task.`, ['toTask']);
    }
  };
  const fresh = (name: string, kind: Kind, body: Op[]): Job => ({ id: `j${seq++}`, label: name, kind, body, at: clock });

  const exec = (ops: Op[]) => {
    for (const op of ops) {
      if (op.op === 'log') {
        out.push(op.text);
        dirty = true;
        snap(`Chạy console.log: “${op.text}” in ra. Code đang chạy không bị ai chen ngang.`);
      } else if (op.op === 'timer') {
        apis.push(fresh(op.name, 'task', op.body));
        snap(`setTimeout giao “${op.name}” cho trình duyệt đếm giờ. Stack đi tiếp ngay.`, ['wait']);
      } else if (op.op === 'then') {
        micro.push(fresh(op.name, 'micro', op.body));
        snap(`Promise đã xong, nên “${op.name}” vào hàng microtask. Nó chờ stack trống.`, ['toMicro']);
      } else if (op.op === 'await') {
        micro.push(fresh(op.name, 'micro', op.body));
        snap('Gặp await: phần còn lại của hàm vào hàng microtask. Hàm trả quyền về cho nơi gọi.', ['toMicro']);
        return;
      } else if (op.op === 'call') {
        stack.push({ id: `j${seq++}`, label: op.name, kind: 'call' });
        snap(`Gọi ${op.name}: thêm một khung lên đỉnh stack.`);
        exec(op.body);
        stack.pop();
        snap(`${op.name} rời stack, quay về nơi đã gọi nó.`);
      } else {
        stack.push({ id: `j${seq++}`, label: op.name, kind: 'work' });
        snap(`“${op.name}” giữ stack ${op.ms}ms. Trong lúc này không vẽ, không nhận cú bấm.`);
        clock += op.ms;
        deliver();
        stack.pop();
      }
      clock += 1;
      deliver();
    }
  };
  const start = (j: Job) => {
    stack.push({ id: j.id, label: j.label, kind: j.kind });
    if (j.click) clickWait = clock - j.at;
  };

  snap('Chưa chạy gì. Cả file script là task đầu tiên trong hàng.');
  for (;;) {
    if (micro.length) {
      const j = micro.shift()!;
      start(j);
      snap(`Stack trống, event loop lấy microtask “${j.label}”. Hàng này được vét sạch trước.`, ['pickMicro'], 'micro');
      exec(j.body);
      stack.pop();
    } else if (dirty) {
      dirty = false;
      painted++;
      snap('Stack trống, hết microtask: giờ trình duyệt mới vẽ được màn hình.', ['paint'], 'paint');
    } else if (tasks.length) {
      const j = tasks.shift()!;
      start(j);
      snap(
        j.click ? `Tới lượt cú bấm. Nó đã chờ ${clickWait}ms trong hàng task.` : `Event loop lấy một task, “${j.label}”, đưa lên stack. Mỗi vòng chỉ một task.`,
        ['pickTask'],
        'task',
      );
      exec(j.body);
      stack.pop();
    } else if (apis.length) {
      clock = Math.max(clock, Math.min(...apis.map((j) => j.at)));
      deliver();
    } else break;
  }
  snap(`Xong. Thứ tự in ra: ${out.join(', ')}.`);
  return frames;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export type Loop = Opts & { pos: number };
const memo = new Map<string, Frame[]>();
export function framesOf(o: Opts): Frame[] {
  const key = `${o.scenario}|${o.split}|${o.heavy}`;
  let f = memo.get(key);
  if (!f) memo.set(key, (f = run(o)));
  return f;
}
export const frameOf = (s: Loop) => {
  const f = framesOf(s);
  return f[Math.min(s.pos, f.length - 1)];
};
export const step = (s: Loop): Loop => ({ ...s, pos: Math.min(s.pos + 1, framesOf(s).length - 1) });
export const settled = (s: Loop) => s.pos >= framesOf(s).length - 1;
