// Đếm số trang (page) phải đọc. Số dòng mỗi trang và số khóa mỗi trang index là ví dụ.
export const ROWS_PER_PAGE = 100;
export const KEYS_PER_PAGE = 200;

export const heapPages = (n: number) => Math.max(1, Math.ceil(n / ROWS_PER_PAGE));

export function indexLevels(n: number): number {
  let pages = Math.max(1, Math.ceil(n / KEYS_PER_PAGE));
  let levels = 1;
  while (pages > 1) {
    pages = Math.ceil(pages / KEYS_PER_PAGE);
    levels++;
  }
  return levels;
}

export function cost(n: number) {
  return { scan: heapPages(n), index: indexLevels(n) + 1 };
}

/** Số trang phải ghi khi thêm một dòng (bỏ qua WAL và việc tách trang thỉnh thoảng xảy ra). */
export const insertWrites = (indexes: number) => 1 + indexes;

export const rowsFromSlider = (exp: number) => Math.round(10 ** exp);

export type Node = { id: number; level: number; keys: number[]; children: Node[] };
const LEAF = 3;
const FAN = 3;

/** Cây B+ nhỏ để vẽ: khóa 1..n*2 bước 2 (chỉ số chẵn), lá chứa 3 khóa. */
export function buildTree(keys: number[]): Node {
  let id = 0;
  const min = new Map<Node, number>();
  let nodes: Node[] = [];
  for (let i = 0; i < keys.length; i += LEAF) {
    const leaf = { id: id++, level: 0, keys: keys.slice(i, i + LEAF), children: [] };
    min.set(leaf, leaf.keys[0]);
    nodes.push(leaf);
  }
  let level = 1;
  while (nodes.length > 1) {
    const up: Node[] = [];
    // chia đều để không có nút chỉ một con
    const groups = Math.ceil(nodes.length / FAN);
    let from = 0;
    for (let g = 0; g < groups; g++) {
      const size = Math.ceil((nodes.length - from) / (groups - g));
      const children = nodes.slice(from, from + size);
      from += size;
      const node = { id: id++, level, keys: children.slice(1).map((c) => min.get(c)!), children };
      min.set(node, min.get(children[0])!);
      up.push(node);
    }
    nodes = up;
    level++;
  }
  return nodes[0];
}

export type Compare = { node: number; key: number; target: number; text: string };

export function search(root: Node, target: number): { compares: Compare[]; path: number[]; found: boolean } {
  const compares: Compare[] = [];
  const path: number[] = [];
  let node = root;
  for (;;) {
    path.push(node.id);
    if (!node.children.length) {
      for (const key of node.keys) {
        const eq = key === target;
        compares.push({ node: node.id, key, target, text: eq ? `${target} = ${key}: tìm thấy trong lá.` : key < target ? `${key} < ${target}: xem khóa kế.` : `${key} > ${target}: không có khóa ${target}.` });
        if (eq) return { compares, path, found: true };
        if (key > target) break;
      }
      return { compares, path, found: false };
    }
    let i = 0;
    for (; i < node.keys.length; i++) {
      const key = node.keys[i];
      const right = target >= key;
      compares.push({ node: node.id, key, target, text: right ? `${target} ≥ ${key}: đi về bên phải ${key}.` : `${target} < ${key}: đi xuống nhánh bên trái ${key}.` });
      if (!right) break;
    }
    node = node.children[i];
  }
}

export type Op = '=' | 'range' | 'in' | 'expr';
export type Where = { sql: string; court?: Op; start?: Op };
export const CLAUSES: Where[] = [
  { sql: 'court_id = 3', court: '=' },
  { sql: 'court_id = 3 AND start_at >= :tu', court: '=', start: 'range' },
  { sql: 'court_id IN (3, 5) AND start_at = :gio', court: 'in', start: '=' },
  { sql: 'court_id > 3 AND start_at = :gio', court: 'range', start: '=' },
  { sql: 'start_at >= :tu', start: 'range' },
  { sql: 'court_id + 0 = 3', court: 'expr' },
];

export type Use = 'ca-hai' | 'cot-dau' | 'khong';

/** Index (court_id, start_at): chỉ dùng tốt khi có tiền tố bên trái. */
export function indexUse(w: Where): { use: Use; why: string } {
  if (!w.court) return { use: 'khong', why: 'Thiếu cột đầu court_id. Index xếp theo sân trước, nên giờ nằm rải rác. (PostgreSQL 18 có skip scan, chỉ lợi khi ít sân.)' };
  if (w.court === 'expr') return { use: 'khong', why: 'Cột bị bọc trong phép tính, index trên court_id không so được.' };
  if (!w.start) return { use: 'cot-dau', why: 'Dùng tiền tố (court_id): nhảy thẳng tới các dòng của sân đó.' };
  if (w.court === 'range') return { use: 'cot-dau', why: 'court_id là khoảng, nên chỉ cột đầu thu hẹp vùng đọc. start_at chỉ để lọc trong vùng đó.' };
  return { use: 'ca-hai', why: 'court_id cố định rồi start_at đã được sắp thứ tự: dùng cả hai cột.' };
}
