import { affected, modules, violations } from './rings.ts';

export type RingEdge = {
  from: string;
  to: string;
  kind: 'clean' | 'violate' | 'impact';
};

/**
 * Danh sách mũi tên import và luồng lan truyền thay đổi trên các vòng phụ thuộc.
 * - `clean`: import hợp lệ (hướng vào trong, hoặc adapter ra db).
 * - `violate`: import sai chiều từ lõi ra ngoài (`booking -> db`).
 * - `impact`: khi vừa đổi database (`swapped`), thay đổi lan ngược chiều import tới các khối bị ảnh hưởng.
 */
export function ringEdges(violated: boolean, swapped: boolean): RingEdge[] {
  const mods = modules(violated);
  const bad = violations(mods);
  const edges: RingEdge[] = [];

  for (const m of mods) {
    for (const to of m.imports) {
      // Mũi tên import port và booking của cùng adapter đè lên nhau, chỉ vẽ mũi tên gần.
      if (m.id === 'repo-impl' && to === 'booking') continue;
      const isBad = bad.some((v) => v.from === m.id && v.to === to);
      edges.push({ from: m.id, to, kind: isBad ? 'violate' : 'clean' });
    }
  }

  if (swapped) {
    const hit = new Set(affected(mods, 'db'));
    for (const m of mods) {
      if (!hit.has(m.id)) continue;
      for (const to of m.imports) {
        if (!hit.has(to)) continue;
        if (m.id === 'repo-impl' && to === 'booking') continue;
        // Thay đổi lan ngược chiều import: từ `to` (bị đổi) ngược về `m.id` (phải sửa theo).
        edges.push({ from: to, to: m.id, kind: 'impact' });
      }
    }
  }

  return edges;
}
