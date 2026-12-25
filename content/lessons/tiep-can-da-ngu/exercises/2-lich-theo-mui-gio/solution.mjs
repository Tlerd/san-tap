export function agenda(startTimes, { locale, timeZone, messages }) {
  const format = new Intl.DateTimeFormat('en-GB', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  });
  const plural = new Intl.PluralRules(locale);
  const days = new Map();
  for (const date of startTimes.map((s) => new Date(s)).sort((a, b) => a - b)) {
    const p = Object.fromEntries(format.formatToParts(date).map((x) => [x.type, x.value]));
    const day = `${p.year}-${p.month}-${p.day}`;
    if (!days.has(day)) days.set(day, []);
    days.get(day).push(`${p.hour}:${p.minute}`);
  }
  return [...days].map(([day, times]) => ({
    day,
    label: (messages[plural.select(times.length)] ?? messages.other).replace('{n}', times.length),
    times,
  }));
}
