export function createRouter({ caches, fetch, version }) {
  const name = `app-${version}`;
  return {
    async handle(request) {
      // Bản ngây thơ: cache-first cho mọi thứ.
      const cache = await caches.open(name);
      const hit = await cache.match(request.url);
      if (hit) return hit;
      const res = await fetch(request);
      await cache.put(request.url, res);
      return res;
    },
    async activate() {},
  };
}
