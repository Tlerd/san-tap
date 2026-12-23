/** Bỏ dấu tiếng Việt để tìm "khoa" ra "khóa". */
export const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');

export const matches = (query: string, ...fields: string[]) => {
  const hay = fold(fields.join(' '));
  return fold(query).split(/\s+/).filter(Boolean).every((w) => hay.includes(w));
};

export type CompileLine = { line: number | null; text: string };

/** "./booking.go:12:5: undefined: x" thành { line: 12, text: "undefined: x" }. */
export function parseCompileError(raw: string, file: string): CompileLine[] {
  const out: CompileLine[] = [];
  for (const l of raw.split('\n')) {
    const s = l.trimEnd();
    if (!s.trim() || /^(# |FAIL\b)/.test(s)) continue;
    const m = /^\s*(?:vet: )?(?:.*[\\/])?([^\\/:\s]+):(\d+)(?::\d+)?:?\s*(.*)$/.exec(s);
    if (m && m[1] === file) out.push({ line: Number(m[2]), text: m[3] || s.trim() });
    else out.push({ line: null, text: s.trim() });
  }
  return out;
}

export type Day = { date: string; count: number; future: boolean };

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Các tuần gần nhất, mỗi tuần từ thứ hai tới chủ nhật, tuần này nằm cuối. */
export function weeksOf(days: { date: string; count: number }[], today: Date, weeks = 12): Day[][] {
  const by = new Map(days.map((d) => [d.date.slice(0, 10), d.count]));
  const back = ((today.getDay() + 6) % 7) + (weeks - 1) * 7;
  const last = iso(today);
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const date = iso(new Date(today.getFullYear(), today.getMonth(), today.getDate() - back + w * 7 + d));
      return { date, count: by.get(date) ?? 0, future: date > last };
    }),
  );
}
