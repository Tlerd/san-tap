export function clsOf(shifts) {
  let best = 0;
  let sum = 0;
  let first = -Infinity;
  let last = -Infinity;
  for (const s of shifts) {
    if (s.hadRecentInput) continue;
    if (s.at - last >= 1000 || s.at - first > 5000) {
      sum = 0;
      first = s.at;
    }
    sum += s.value;
    last = s.at;
    best = Math.max(best, sum);
  }
  return best;
}

export function inpOf(durations) {
  if (durations.length === 0) return null;
  return [...durations].sort((a, b) => b - a)[Math.floor(durations.length / 50)];
}

export function summarize(views) {
  const groups = Object.groupBy(views, (v) => v.device);
  return Object.fromEntries(
    Object.entries(groups).map(([device, list]) => {
      const sorted = list.map((v) => v.lcp).sort((a, b) => a - b);
      const p75 = sorted[Math.ceil(sorted.length * 0.75) - 1];
      const rating = p75 <= 2500 ? 'good' : p75 > 4000 ? 'poor' : 'needs-improvement';
      return [device, { p75, rating }];
    }),
  );
}
