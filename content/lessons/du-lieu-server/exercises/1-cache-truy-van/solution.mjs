export function createQueryCache({ fetcher, now, staleMs }) {
  const entries = new Map();

  const entry = (key) => {
    if (!entries.has(key)) entries.set(key, { data: undefined, at: 0, stale: true, gen: 0, inFlight: null });
    return entries.get(key);
  };

  const load = (key, e) => {
    const gen = e.gen;
    const promise = fetcher(key)
      .then((data) => {
        if (gen === e.gen) Object.assign(e, { data, at: now(), stale: false });
        return data;
      })
      .finally(() => {
        if (e.inFlight === promise) e.inFlight = null;
      });
    e.inFlight = promise;
    return promise;
  };

  return {
    read(key) {
      const e = entry(key);
      const fresh = !e.stale && now() - e.at < staleMs;
      const refreshing = fresh ? null : (e.inFlight ?? load(key, e));
      return { data: e.data, refreshing };
    },
    peek(key) {
      return entries.get(key)?.data;
    },
    invalidate(prefix) {
      for (const [key, e] of entries) {
        if (!key.startsWith(prefix)) continue;
        e.gen++;
        e.stale = true;
        e.inFlight = null;
      }
    },
  };
}
