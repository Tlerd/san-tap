import { permutation, type Rng } from './shuffle.ts';

/** Xáo các dòng sao cho kết quả không tình cờ đã đúng. */
export function shuffleLines(lines: string[], rng: Rng = Math.random): number[] {
  const solved = (o: number[]) => o.every((v, i) => lines[v] === lines[i]);
  let order = permutation(lines.length, rng);
  for (let i = 0; i < 10 && solved(order); i++) order = permutation(lines.length, rng);
  return solved(order) ? order.slice().reverse() : order;
}

export function move(order: number[], from: number, to: number): number[] {
  if (from === to || from < 0 || to < 0 || from >= order.length || to >= order.length) return order;
  const next = order.slice();
  const [x] = next.splice(from, 1);
  next.splice(to, 0, x);
  return next;
}

/**
 * Chấm từng dòng. Dòng nằm trong dãy con chung dài nhất là đúng thứ tự, dòng còn lại cần dời.
 * So theo nội dung nên hai dòng giống hệt nhau đổi chỗ cho nhau vẫn đúng.
 */
export function checkLines(lines: string[], order: number[]): { ok: boolean[]; solved: boolean } {
  const got = order.map((i) => lines[i]);
  const n = lines.length;
  const L = Array.from({ length: n + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) L[i][j] = got[i] === lines[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const ok = new Array<boolean>(n).fill(false);
  for (let i = 0, j = 0; i < n && j < n; ) {
    if (got[i] === lines[j]) {
      ok[i] = true;
      i++;
      j++;
    } else if (L[i + 1][j] >= L[i][j + 1]) i++;
    else j++;
  }
  return { ok, solved: ok.every(Boolean) };
}
