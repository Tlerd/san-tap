const holds = new Map();

// Sửa hàm này.
export function createHolds(now, ttl) {
  return {
    holds,
    hold(slot, user) {
      this.holds.set(slot, { user, until: now() + ttl });
      return true;
    },
    release(slot) {
      return this.holds.delete(slot);
    },
    holder(slot) {
      return this.holds.get(slot)?.user ?? null;
    },
  };
}
