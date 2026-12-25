export function createHolds(now, ttl) {
  const holds = new Map();

  function holder(slot) {
    const h = holds.get(slot);
    return h && now() < h.until ? h.user : null;
  }

  function hold(slot, user) {
    const current = holder(slot);
    if (current !== null && current !== user) return false;
    holds.set(slot, { user, until: now() + ttl });
    return true;
  }

  function release(slot, user) {
    if (holder(slot) !== user) return false;
    return holds.delete(slot);
  }

  return { hold, release, holder };
}
