export type Rng = () => number;

/** Trả về một hoán vị của 0..n-1: phần tử thứ i cho biết vị trí i đang hiện mục gốc nào. */
export function permutation(n: number, rng: Rng = Math.random): number[] {
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/** Đổi các vị trí đang hiện về chỉ số gốc, xếp tăng dần như server lưu. */
export const toOriginal = (order: number[], shown: Iterable<number>): number[] => [...shown].map((i) => order[i]).sort((a, b) => a - b);

/** "1.200" và "1 200" là 1200, "2,5" là 2.5. Trả null khi không phải số. */
export function parseNumber(input: string): number | null {
  let s = input.trim().replace(/[\s_]/g, '');
  if (/^-?\d{1,3}([.,]\d{3})+$/.test(s) && !/^-?0[.,]/.test(s)) s = s.replace(/[.,]/g, '');
  else s = s.replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  return Number(s);
}
