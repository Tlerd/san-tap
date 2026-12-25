const foldChar = (ch) => ch.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace('đ', 'd');
const fold = (text) => Array.from(text.normalize('NFC'), foldChar).join('');

function merge(ranges) {
  const out = [];
  for (const [start, end] of ranges.sort((a, b) => a[0] - b[0])) {
    const last = out.at(-1);
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else out.push([start, end]);
  }
  return out;
}

export function search(names, query) {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const results = [];
  for (const raw of names) {
    const name = raw.normalize('NFC');
    const folded = fold(name);
    if (!words.every((w) => folded.includes(w))) continue;
    const ranges = words.map((w) => [folded.indexOf(w), folded.indexOf(w) + w.length]);
    results.push({ name, ranges: merge(ranges) });
  }
  return results.sort((a, b) => a.name.localeCompare(b.name, 'vi'));
}
