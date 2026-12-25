export function createFavorites({ initial, send }) {
  const confirmed = new Set(initial);
  const lastApplied = new Map();
  let queue = [];
  let seq = 0;
  let lastError = null;

  const shown = () => {
    const set = new Set(confirmed);
    for (const c of queue) c.on ? set.add(c.courtId) : set.delete(c.courtId);
    return set;
  };

  return {
    toggle(courtId) {
      const command = { seq: ++seq, courtId, on: !shown().has(courtId) };
      queue.push(command);
      lastError = null;
      const done = () => {
        queue = queue.filter((c) => c !== command);
      };
      return send({ courtId, on: command.on }).then(
        () => {
          done();
          if (command.seq < (lastApplied.get(courtId) ?? 0)) return;
          lastApplied.set(courtId, command.seq);
          command.on ? confirmed.add(courtId) : confirmed.delete(courtId);
        },
        (e) => {
          done();
          lastError = e.message;
        },
      );
    },
    view: () => [...shown()].sort(),
    pending: () => queue.length,
    error: () => lastError,
  };
}
