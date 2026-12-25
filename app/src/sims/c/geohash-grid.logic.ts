/** A flat 8 km square. Each precision level splits every cell in four. */
export const SIZE = 8;
export type Point = { x: number; y: number };
export type Cell = { col: number; row: number };

export const VENUES: (Point & { name: string })[] = [
  { name: 'S1', x: 3.2, y: 3.1 },
  { name: 'S2', x: 4.2, y: 3.5 },
  { name: 'S3', x: 3.5, y: 4.3 },
  { name: 'S4', x: 2.4, y: 2.5 },
  { name: 'S5', x: 4.9, y: 4.6 },
  { name: 'S6', x: 1.1, y: 6.7 },
  { name: 'S7', x: 6.6, y: 1.4 },
  { name: 'S8', x: 5.6, y: 3.1 },
  { name: 'S9', x: 2.8, y: 4.9 },
  { name: 'S10', x: 7.1, y: 6.2 },
];

export const cellSide = (precision: number) => SIZE / 2 ** precision;

export function cellOf(p: Point, precision: number): Cell {
  const n = 2 ** precision;
  const at = (v: number) => Math.min(n - 1, Math.max(0, Math.floor((v / SIZE) * n)));
  return { col: at(p.x), row: at(p.y) };
}

/** One digit 0..3 per level, so a shared prefix means a shared bigger cell. */
export function code(c: Cell, precision: number): string {
  let out = '';
  for (let i = precision - 1; i >= 0; i--) out += String((((c.row >> i) & 1) << 1) | ((c.col >> i) & 1));
  return out;
}

export function cellsToSearch(q: Point, precision: number, around: boolean): Cell[] {
  const c = cellOf(q, precision);
  if (!around) return [c];
  const n = 2 ** precision;
  const out: Cell[] = [];
  for (let row = c.row - 1; row <= c.row + 1; row++)
    for (let col = c.col - 1; col <= c.col + 1; col++) if (row >= 0 && col >= 0 && row < n && col < n) out.push({ col, row });
  return out;
}

export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export function search(q: Point, precision: number, around: boolean, radius: number) {
  const codes = new Set(cellsToSearch(q, precision, around).map((c) => code(c, precision)));
  const rows = VENUES.map((v) => {
    const candidate = codes.has(code(cellOf(v, precision), precision));
    const d = distance(q, v);
    const near = d <= radius;
    return { ...v, d, candidate, found: candidate && near, missed: !candidate && near };
  });
  return { rows, candidates: rows.filter((r) => r.candidate).length, found: rows.filter((r) => r.found), missed: rows.filter((r) => r.missed) };
}
