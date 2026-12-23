/** Số cửa sổ sáng của một tầng. Có tiến độ thì sáng ít nhất một, chỉ sáng hết khi đủ 100%. */
export function litWindows(pct: number, total: number): number {
  const p = Math.max(0, Math.min(100, Number.isFinite(pct) ? pct : 0));
  if (p === 0) return 0;
  if (p >= 100) return total;
  return Math.max(1, Math.min(total - 1, Math.round((p / 100) * total)));
}
