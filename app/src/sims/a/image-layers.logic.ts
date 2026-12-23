// Cache layer của Docker. Kích thước và thời gian là ví dụ.
export type Change = 'nothing' | 'code' | 'deps' | 'base';
export type Input = { change: Change; swapped: boolean; multi: boolean };
export type Layer = { id: string; line: string; mb: number; sec: number; stage: 'build' | 'run' };
export type Built = Layer & { cached: boolean; why: string };

export function layers({ swapped, multi }: Pick<Input, 'swapped' | 'multi'>): Layer[] {
  const b = (id: string, line: string, mb: number, sec: number): Layer => ({ id, line, mb, sec, stage: 'build' });
  const mod = b('mod', 'COPY go.mod go.sum ./', 0.1, 1);
  const src = b('src', 'COPY . .', 5, 2);
  const [first, second] = swapped ? [src, mod] : [mod, src];
  const build = [
    b('base', multi ? 'FROM golang:1.27 AS build' : 'FROM golang:1.27', 850, 40),
    first,
    b('download', 'RUN go mod download', 200, 45),
    second,
    b('compile', 'RUN go build -o /server', 120, 30),
  ];
  if (!multi) return build;
  return [
    ...build,
    { id: 'runbase', line: 'FROM alpine:3', mb: 8, sec: 3, stage: 'run' },
    { id: 'copybin', line: 'COPY --from=build /server /server', mb: 20, sec: 1, stage: 'run' },
  ];
}

const own = (id: string, change: Change) =>
  (id === 'base' && change === 'base') || (id === 'mod' && change === 'deps') || (id === 'src' && (change === 'code' || change === 'deps'));

const REASON: Record<Change, string> = { nothing: '', code: 'mã nguồn đổi', deps: 'go.mod đổi', base: 'base image đổi' };

export function build(input: Input): { layers: Built[]; seconds: number; finalMB: number } {
  let dirty = false;
  const out: Built[] = layers(input).map((l) => {
    if (l.id === 'runbase') return { ...l, cached: true, why: 'image nền của stage chạy không đổi' };
    if (l.id === 'copybin') {
      const changed = input.change !== 'nothing';
      return { ...l, cached: !changed, why: changed ? 'file /server được build lại' : 'file chép sang y như cũ' };
    }
    const mine = own(l.id, input.change);
    const why = mine ? REASON[input.change] : dirty ? 'layer phía trên đã build lại' : 'đầu vào và các layer trên không đổi';
    dirty ||= mine;
    return { ...l, cached: !dirty, why };
  });
  const seconds = out.reduce((a, l) => a + (l.cached ? 0 : l.sec), 0);
  const finalMB = Math.round(out.filter((l) => !input.multi || l.stage === 'run').reduce((a, l) => a + l.mb, 0));
  return { layers: out, seconds, finalMB };
}
