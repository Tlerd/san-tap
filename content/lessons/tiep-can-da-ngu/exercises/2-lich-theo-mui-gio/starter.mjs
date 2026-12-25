export function agenda(startTimes, { locale, timeZone, messages }) {
  // Bản ngây thơ: cắt chuỗi UTC.
  const days = new Map();
  for (const s of startTimes) {
    const day = s.slice(0, 10);
    if (!days.has(day)) days.set(day, []);
    days.get(day).push(s.slice(11, 16));
  }
  return [...days].map(([day, times]) => ({ day, label: messages.other.replace('{n}', times.length), times }));
}
