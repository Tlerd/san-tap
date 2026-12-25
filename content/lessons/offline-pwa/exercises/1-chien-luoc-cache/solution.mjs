export function createRouter({ caches, fetch, version }) {
  const name = `app-${version}`;
  return {
    async handle(request) {
      const { pathname } = new URL(request.url);
      if (request.method !== 'GET' || pathname.startsWith('/api/')) return fetch(request);
      if (pathname.startsWith('/assets/')) {
        const cache = await caches.open(name);
        const hit = await cache.match(request.url);
        if (hit) return hit;
        const res = await fetch(request);
        if (res.ok) await cache.put(request.url, res.clone());
        return res;
      }
      if (request.mode === 'navigate') {
        try {
          return await fetch(request);
        } catch {
          return (await caches.open(name)).match('/offline.html');
        }
      }
      return fetch(request);
    },
    async activate() {
      const old = (await caches.keys()).filter((k) => k.startsWith('app-') && k !== name);
      await Promise.all(old.map((k) => caches.delete(k)));
    },
  };
}
