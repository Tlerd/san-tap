export function createSearch({ search, onResult, onError, delay, timers }) {
  let timer;
  let controller;

  function stop() {
    timers.clearTimeout(timer);
    controller?.abort();
  }

  function type(text) {
    stop();
    timer = timers.setTimeout(async () => {
      const mine = new AbortController();
      controller = mine;
      try {
        const data = await search(text, { signal: mine.signal });
        if (!mine.signal.aborted) onResult(text, data);
      } catch (error) {
        if (!mine.signal.aborted) onError(error);
      }
    }, delay);
  }

  return { type, stop };
}
