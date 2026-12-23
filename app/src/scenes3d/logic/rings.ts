/** Đồ thị import giữa các module. Số vòng càng nhỏ càng nằm trong lõi. */
export type Layer = 0 | 1 | 2 | 3;
export type Mod = { id: string; layer: Layer; imports: string[] };
export type DB = 'postgres' | 'memory';

export function modules(violated: boolean): Mod[] {
  return [
    { id: 'booking', layer: 0, imports: violated ? ['db'] : [] },
    { id: 'book-court', layer: 1, imports: ['booking'] },
    { id: 'repo-port', layer: 1, imports: ['booking'] },
    { id: 'http-handler', layer: 2, imports: ['book-court'] },
    { id: 'repo-impl', layer: 2, imports: ['repo-port', 'booking', 'db'] },
    { id: 'router', layer: 3, imports: [] },
    { id: 'db', layer: 3, imports: [] },
  ];
}

/** Import từ vòng trong ra vòng ngoài là vi phạm, trừ adapter: việc của nó là chạm vào công nghệ bên ngoài. */
export function violations(mods: Mod[]): { from: string; to: string }[] {
  const layer = new Map(mods.map((m) => [m.id, m.layer]));
  return mods.flatMap((m) => m.imports.filter((i) => layer.get(i)! > m.layer && m.layer < 2).map((to) => ({ from: m.id, to })));
}

/** Các module phải xem lại khi `changed` đổi: đi ngược chiều import. Port không import adapter, nên thay đổi dừng ở adapter. */
export function affected(mods: Mod[], changed: string): string[] {
  const seen = new Set<string>([changed]);
  const queue = [changed];
  while (queue.length) {
    const cur = queue.shift()!;
    for (const m of mods)
      if (m.imports.includes(cur) && !seen.has(m.id)) {
        seen.add(m.id);
        queue.push(m.id);
      }
  }
  return mods.filter((m) => seen.has(m.id)).map((m) => m.id);
}
