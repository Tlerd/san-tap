export function createAvailability({ load, connect, schedule, retryMs }) {
  let state = { free: [], stale: true };
  let loads = 0;
  let generation = 0;
  let stream = null;
  let cancelRetry = () => {};
  const listeners = new Set();

  const set = (next) => {
    state = next;
    for (const listener of listeners) listener();
  };

  async function reload() {
    const mine = ++loads;
    try {
      const free = await load();
      if (mine === loads) set({ free, stale: false });
    } catch {
      if (mine === loads) set({ free: state.free, stale: true });
    }
  }

  function open() {
    const mine = ++generation;
    stream = connect({
      onChange() {
        if (mine === generation) reload();
      },
      onClose() {
        if (mine !== generation) return;
        generation++;
        loads++;
        set({ free: state.free, stale: true });
        cancelRetry = schedule(open, retryMs);
      },
    });
    reload();
  }

  return {
    start: open,
    stop() {
      generation++;
      loads++;
      cancelRetry();
      stream?.close();
    },
    reload,
    get: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
