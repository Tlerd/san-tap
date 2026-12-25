export function createScheduler(requestFrame) {
  let reads = [];
  let writes = [];
  let scheduled = false;

  const request = () => {
    if (scheduled) return;
    scheduled = true;
    requestFrame(flush);
  };

  function flush() {
    let failure = null;
    const run = (list) => {
      for (const fn of list) {
        try {
          fn();
        } catch (error) {
          failure ??= { error };
        }
      }
    };
    const r = reads;
    reads = [];
    run(r);
    const w = writes;
    writes = [];
    scheduled = false;
    if (reads.length) request();
    run(w);
    if (failure) throw failure.error;
  }

  return {
    measure(fn) {
      reads.push(fn);
      request();
    },
    mutate(fn) {
      writes.push(fn);
      request();
    },
  };
}
