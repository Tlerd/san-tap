export function createStream({ connect, schedule, random, onEvent, baseMs, maxMs, silenceMs }) {
  let generation = 0;
  let connection = null;
  let lastId = 0;
  let failures = 0;
  let cancelWatch = () => {};
  let cancelRetry = () => {};

  const release = () => {
    generation++;
    cancelWatch();
    cancelRetry();
    connection?.close();
    connection = null;
  };

  const drop = () => {
    release();
    const delay = random() * Math.min(maxMs, baseMs * 2 ** failures);
    failures++;
    cancelRetry = schedule(open, delay);
  };

  const watch = () => {
    cancelWatch();
    cancelWatch = schedule(drop, silenceMs);
  };

  function open() {
    const mine = ++generation;
    watch();
    connection = connect(lastId, {
      onMessage(msg) {
        if (mine !== generation) return;
        failures = 0;
        watch();
        if (msg.ping || msg.id <= lastId) return;
        lastId = msg.id;
        onEvent(msg);
      },
      onClose() {
        if (mine === generation) drop();
      },
    });
  }

  return { start: open, stop: release };
}
