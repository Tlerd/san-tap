export function createAvailability({ load, connect, schedule, retryMs }) {
  let free = [];
  let stream = null;
  const listeners = new Set();

  async function reload() {
    // Bản ngây thơ: ai về sau thắng, lỗi thì xóa sạch.
    free = await load().catch(() => []);
    for (const listener of listeners) listener();
  }

  return {
    start() {
      stream = connect({ onChange: reload, onClose: () => {} });
      reload();
    },
    stop: () => stream?.close(),
    reload,
    get: () => ({ free, stale: false }),
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
