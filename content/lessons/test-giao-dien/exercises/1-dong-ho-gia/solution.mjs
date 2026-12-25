export function createClock() {
  let time = 0;
  let nextId = 1;
  const timers = new Map();
  return {
    now: () => time,
    setTimeout(fn, ms = 0) {
      const id = nextId++;
      timers.set(id, { at: time + ms, fn });
      return id;
    },
    clearTimeout: (id) => void timers.delete(id),
    advance(ms) {
      const end = time + ms;
      for (;;) {
        let next = null;
        for (const [id, t] of timers) if (t.at <= end && (!next || t.at < next.at)) next = { id, ...t };
        if (!next) break;
        timers.delete(next.id);
        time = next.at;
        next.fn();
      }
      time = end;
    },
  };
}
