export type Op =
  | { do: 'log'; text: string; line: number }
  | { do: 'timeout'; name: string; line: number; body: Op[] }
  | { do: 'micro'; name: string; line: number; body: Op[] }
  | { do: 'call'; name: string; line: number; body: Op[] }
  | { do: 'await'; name: string; line: number; rest: Op[] }
  | { do: 'busy'; line: number }
  | { do: 'click'; name: string; body: Op[] };

export type Snippet = { id: string; label: string; code: string[]; main: Op[] };
export type Frame = { line: number; stack: string[]; micro: string[]; task: string[]; out: string[]; screen: string; text: string };

type Job = { name: string; body: Op[] };

const log = (text: string, line: number): Op => ({ do: 'log', text, line });

export const SNIPPETS: Snippet[] = [
  {
    id: 'timeout',
    label: 'setTimeout và Promise',
    code: ["console.log('A');", "setTimeout(() => console.log('B'), 0);", "Promise.resolve().then(() => console.log('C'));", "console.log('D');"],
    main: [
      log('A', 0),
      { do: 'timeout', name: "in 'B'", line: 1, body: [log('B', 1)] },
      { do: 'micro', name: "in 'C'", line: 2, body: [log('C', 2)] },
      log('D', 3),
    ],
  },
  {
    id: 'await',
    label: 'Thứ tự của await',
    code: ['async function f() {', "  console.log('1');", '  await g();', "  console.log('3');", '}', "async function g() { console.log('2'); }", "console.log('0');", 'f();', "console.log('4');"],
    main: [
      log('0', 6),
      { do: 'call', name: 'f()', line: 7, body: [log('1', 1), { do: 'call', name: 'g()', line: 2, body: [log('2', 5)] }, { do: 'await', name: 'phần sau await của f', line: 2, rest: [log('3', 3)] }] },
      log('4', 8),
    ],
  },
  {
    id: 'chain',
    label: 'Microtask sinh microtask',
    code: ["setTimeout(() => console.log('task'), 0);", 'Promise.resolve().then(() => {', "  console.log('m1');", "  queueMicrotask(() => console.log('m2'));", '});'],
    main: [
      { do: 'timeout', name: "in 'task'", line: 0, body: [log('task', 0)] },
      { do: 'micro', name: 'then', line: 1, body: [log('m1', 2), { do: 'micro', name: "in 'm2'", line: 3, body: [log('m2', 3)] }] },
    ],
  },
  {
    id: 'block',
    label: 'Tác vụ dài chặn cú click',
    code: ["button.onclick = () => console.log('click');", 'setTimeout(() => {', '  tinhTrong3Giay();', "  console.log('xong');", '}, 0);', '// người dùng bấm nút trong lúc đang tính'],
    main: [{ do: 'timeout', name: 'tính 3 giây', line: 1, body: [{ do: 'busy', line: 2 }, { do: 'click', name: 'onclick', body: [log('click', 0)] }, log('xong', 3)] }],
  },
];

export function run(s: Snippet): Frame[] {
  const stack: string[] = [];
  const micro: Job[] = [];
  const task: Job[] = [];
  const out: string[] = [];
  let screen = 'rảnh';
  const frames: Frame[] = [];
  const snap = (line: number, text: string) =>
    frames.push({ line, text, screen, stack: [...stack], micro: micro.map((j) => j.name), task: task.map((j) => j.name), out: [...out] });

  const exec = (ops: Op[]) => {
    for (const op of ops) {
      if (op.do === 'log') {
        out.push(op.text);
        snap(op.line, `console.log chạy ngay trên call stack và in "${op.text}".`);
      } else if (op.do === 'timeout') {
        task.push({ name: op.name, body: op.body });
        snap(op.line, 'setTimeout chỉ hẹn giờ. Hết giờ (0 ms), callback vào hàng task và phải chờ call stack trống.');
      } else if (op.do === 'micro') {
        micro.push({ name: op.name, body: op.body });
        snap(op.line, 'Callback vào hàng microtask. Nó chạy ngay khi đoạn code hiện tại xong, trước mọi task.');
      } else if (op.do === 'call') {
        stack.push(op.name);
        snap(op.line, `Gọi ${op.name}: chạy đồng bộ cho tới await đầu tiên.`);
        exec(op.body);
        stack.pop();
      } else if (op.do === 'await') {
        micro.push({ name: op.name, body: op.rest });
        snap(op.line, 'await tạm dừng f: phần còn lại thành một microtask. f trả quyền về cho code gọi nó, nên dòng sau f() chạy trước.');
      } else if (op.do === 'busy') {
        screen = 'đứng hình';
        snap(op.line, 'Vòng tính 3 giây giữ call stack. Trình duyệt không vẽ lại và không chạy được callback nào khác.');
      } else {
        task.push({ name: op.name, body: op.body });
        snap(5, 'Người dùng bấm nút. Sự kiện click xếp vào hàng task, nhưng chưa được chạy vì stack còn bận.');
      }
    }
  };

  stack.push('script');
  snap(-1, 'Cả đoạn script là task đầu tiên.');
  exec(s.main);
  stack.pop();
  for (;;) {
    while (micro.length) {
      const job = micro.shift()!;
      stack.push(job.name);
      snap(-1, `Call stack trống: lấy microtask "${job.name}". Hàng microtask phải cạn hết mới tới lượt khác.`);
      exec(job.body);
      stack.pop();
    }
    screen = 'vẽ màn hình';
    snap(-1, 'Hàng microtask đã cạn. Lúc này trình duyệt mới có cơ hội vẽ lại màn hình.');
    screen = 'rảnh';
    const job = task.shift();
    if (!job) break;
    stack.push(job.name);
    snap(-1, `Event loop lấy đúng một task: "${job.name}".`);
    exec(job.body);
    stack.pop();
  }
  frames[frames.length - 1].text = `Xong. Thứ tự in ra: ${out.join(', ')}.`;
  return frames;
}

export const answer = (s: Snippet) => run(s).at(-1)!.out;
