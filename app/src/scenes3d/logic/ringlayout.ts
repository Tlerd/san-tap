/** Chỗ đứng của các cache server quanh vòng băm, và đường đi khi tra một khoá. Vị trí trên vòng nằm trong [0, 1). */

/** Đẩy các góc ra xa nhau ít nhất `gap`, giữ nguyên thứ tự trên vòng và xê dịch ít nhất có thể. */
export function spread(at: number[], gap: number): number[] {
  const n = at.length;
  if (n < 2) return [...at];
  const g = Math.min(gap, 0.999 / n);
  const out = [...at];
  const order = at.map((_, i) => i).sort((a, b) => at[a] - at[b]);
  for (let round = 0; round < 200; round++) {
    let moved = false;
    for (let k = 0; k < n; k++) {
      const i = order[k];
      const j = order[(k + 1) % n];
      const d = out[j] - out[i] + (k === n - 1 ? 1 : 0);
      if (d < g - 1e-6) {
        const push = (g - d) / 2;
        out[i] -= push;
        out[j] += push;
        moved = true;
      }
    }
    if (!moved) break;
  }
  return out.map((p) => (p >= 0 && p < 1 ? p : ((p % 1) + 1) % 1));
}

/** Node ảo đầu tiên gặp khi đi theo chiều tăng từ `pos`; hết vòng thì quay lại đầu. */
export function firstAfter<T extends { pos: number }>(ring: T[], pos: number): T | null {
  return ring.find((v) => v.pos >= pos) ?? ring[0] ?? null;
}

/** Các điểm trên cung đi từ `from` tới `to` theo chiều tăng. */
export function walk(from: number, to: number, step = 0.01): number[] {
  const len = (to - from + 1) % 1;
  const n = Math.max(1, Math.ceil(len / step));
  return Array.from({ length: n + 1 }, (_, i) => (from + (len * i) / n) % 1);
}
