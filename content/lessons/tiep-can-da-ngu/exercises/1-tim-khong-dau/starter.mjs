export function search(names, query) {
  // Bản ngây thơ: chỉ hạ chữ thường.
  const q = query.toLowerCase();
  return names
    .filter((name) => name.toLowerCase().includes(q))
    .map((name) => {
      const start = name.toLowerCase().indexOf(q);
      return { name, ranges: [[start, start + q.length]] };
    });
}
