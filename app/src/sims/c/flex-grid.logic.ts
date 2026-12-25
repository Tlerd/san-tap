export type Config = {
  mode: 'flex' | 'grid';
  width: number;
  direction: 'row' | 'column';
  justify: 'flex-start' | 'center' | 'flex-end' | 'space-between' | 'space-around' | 'space-evenly';
  align: 'stretch' | 'flex-start' | 'center' | 'flex-end';
  wrap: boolean;
  gap: number;
  template: number;
};

export const START: Config = { mode: 'flex', width: 320, direction: 'row', justify: 'flex-start', align: 'stretch', wrap: false, gap: 8, template: 0 };
export const TEMPLATES = ['1fr 1fr 1fr', '80px 1fr', '2fr 1fr', 'repeat(auto-fit, minmax(90px, 1fr))'];

export function css(c: Config): string {
  const head = [`width: ${c.width}px;`];
  const body =
    c.mode === 'flex'
      ? ['display: flex;', `flex-direction: ${c.direction};`, `justify-content: ${c.justify};`, `align-items: ${c.align};`, `flex-wrap: ${c.wrap ? 'wrap' : 'nowrap'};`]
      : ['display: grid;', `grid-template-columns: ${TEMPLATES[c.template]};`];
  return ['.khung {', ...[...head, ...body, `gap: ${c.gap}px;`].map((l) => `  ${l}`), '}'].join('\n');
}

export const axes = (direction: Config['direction']) =>
  direction === 'row'
    ? { main: 'ngang, từ trái sang phải', cross: 'dọc, từ trên xuống' }
    : { main: 'dọc, từ trên xuống', cross: 'ngang, từ trái sang phải' };

/** How many 90px columns auto-fit can make: n*90 + (n-1)*gap <= width. */
export const autoColumns = (width: number, gap: number, min = 90) => Math.max(1, Math.floor((width + gap) / (min + gap)));

const JUSTIFY: Record<Config['justify'], string> = {
  'flex-start': 'dồn các box về đầu trục chính',
  center: 'đưa cả nhóm vào giữa trục chính',
  'flex-end': 'dồn về cuối trục chính',
  'space-between': 'đẩy hai box ngoài cùng sát mép, chia đều khoảng trống ở giữa',
  'space-around': 'cho mỗi box hai khoảng trống bằng nhau ở hai bên',
  'space-evenly': 'chia mọi khoảng trống bằng nhau, kể cả hai mép',
};
const ALIGN: Record<Config['align'], string> = {
  stretch: 'kéo box cho đầy trục phụ (box không đặt sẵn kích thước ở trục đó)',
  'flex-start': 'đặt box ở đầu trục phụ',
  center: 'canh box giữa trục phụ',
  'flex-end': 'đặt box ở cuối trục phụ',
};

export function explain(key: keyof Config | 'start', c: Config): string {
  if (key === 'start') return 'Đổi một thuộc tính và xem box di chuyển. CSS bên dưới đổi theo.';
  if (key === 'justify') return `justify-content: ${c.justify} ${JUSTIFY[c.justify]}. Nó chỉ có việc để làm khi trục chính còn chỗ trống.`;
  if (key === 'align') return `align-items: ${c.align} ${ALIGN[c.align]}.`;
  if (key === 'direction') return `Trục chính giờ là ${axes(c.direction).main}. justify-content đi theo trục chính, align-items đi theo trục phụ, nên chúng đổi hướng theo.`;
  if (key === 'wrap') return c.wrap ? 'flex-wrap: wrap cho box xuống dòng khi hết chỗ.' : 'nowrap giữ mọi box trên một dòng: box co lại, co hết mức thì tràn ra ngoài.';
  if (key === 'gap') return `gap: ${c.gap}px chỉ chen giữa các box, không thêm ở mép khung.`;
  if (key === 'mode') return c.mode === 'grid' ? 'Grid: bạn khai báo cột trước, box lần lượt rơi vào từng ô.' : 'Flex: xếp theo một trục, kích thước box quyết định chỗ đứng.';
  if (c.mode === 'grid' && c.template === 3) return `auto-fit đang xếp được ${autoColumns(c.width, c.gap)} cột (mỗi cột ít nhất 90px). Đổi chiều rộng là số cột đổi, không cần media query.`;
  if (c.mode === 'grid') return `Cột ${TEMPLATES[c.template]}: fr chia phần chỗ còn lại sau khi trừ cột px và gap.`;
  return `Khung rộng ${c.width}px. ${c.wrap ? 'Hết chỗ thì box xuống dòng.' : 'Không wrap nên box phải co để vừa một dòng.'}`;
}
