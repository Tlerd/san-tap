export function createOutbox({ storage, send, newKey }) {
  const state = storage.load() ?? { pending: [], failed: [] };
  let running = null;

  async function run() {
    while (state.pending.length > 0) {
      const item = state.pending[0];
      let status;
      try {
        ({ status } = await send(item));
      } catch {
        return;
      }
      const ok = status >= 200 && status < 300;
      const rejected = status >= 400 && status < 500 && status !== 408 && status !== 429;
      if (!ok && !rejected) return;
      state.pending.shift();
      if (rejected) state.failed.push({ ...item, status });
      storage.save(state);
    }
  }

  return {
    add(command) {
      state.pending.push({ key: newKey(), command });
      storage.save(state);
    },
    flush() {
      running ??= run().finally(() => (running = null));
      return running;
    },
    pending: () => [...state.pending],
    failed: () => [...state.failed],
  };
}
