export const DOCS = [
  { id: 1, text: 'Sân cầu lông Bình Thạnh, có chỗ gửi xe' },
  { id: 2, text: 'Sân bóng đá mini Thủ Đức, sân cỏ mới' },
  { id: 3, text: 'CLB cầu lông Thủ Đức mở cửa tới khuya' },
  { id: 4, text: 'Sân pickleball Bình Thạnh có mái che' },
  { id: 5, text: 'San cau long gia re gan cau Binh Trieu' },
];

export const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');

export function tokens(text: string, folded: boolean): string[] {
  const list = text.normalize('NFC').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  return folded ? list.map(fold) : list;
}

export type Posting = { doc: number; tf: number };
export function buildIndex(folded: boolean): Map<string, Posting[]> {
  const index = new Map<string, Posting[]>();
  for (const d of DOCS)
    for (const t of tokens(d.text, folded)) {
      const list = index.get(t) ?? [];
      if (!index.has(t)) index.set(t, list);
      const p = list.at(-1);
      if (p?.doc === d.id) p.tf++;
      else list.push({ doc: d.id, tf: 1 });
    }
  return index;
}

export function search(query: string, folded: boolean, all: boolean) {
  const index = buildIndex(folded);
  const terms = [...new Set(tokens(query, folded))].map((term) => {
    const postings = index.get(term) ?? [];
    return { term, postings, idf: postings.length ? Math.log(1 + DOCS.length / postings.length) : 0 };
  });
  const ids = DOCS.map((d) => d.id).filter((id) => {
    const has = terms.map((t) => t.postings.some((p) => p.doc === id));
    return terms.length > 0 && (all ? has.every(Boolean) : has.some(Boolean));
  });
  const hits = ids
    .map((id) => ({ id, score: terms.reduce((s, t) => s + (t.postings.find((p) => p.doc === id)?.tf ?? 0) * t.idf, 0) }))
    .sort((a, b) => b.score - a.score || a.id - b.id);
  return { terms, hits };
}
