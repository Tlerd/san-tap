export const ip = (a: number, b: number, c: number, d: number) => ((a << 24) | (b << 16) | (c << 8) | d) >>> 0;
export const text = (n: number) => [24, 16, 8, 0].map((s) => (n >>> s) & 255).join('.');

export function block(address: number, prefix: number) {
  const size = 2 ** (32 - prefix);
  const first = address - (address % size);
  return { prefix, size, first, last: first + size - 1, classic: Math.max(0, size - 2), cloud: Math.max(0, size - 5) };
}
export type Block = ReturnType<typeof block>;

export const contains = (b: Block, address: number) => address >= b.first && address <= b.last;
export const overlaps = (a: Block, b: Block) => a.first <= b.last && b.first <= a.last;
