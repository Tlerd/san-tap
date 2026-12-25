export function createStream({ connect, schedule, random, onEvent, baseMs, maxMs, silenceMs }) {
  let connection = null;

  function open() {
    // Bản ngây thơ: nối lại ngay sau baseMs, quên vị trí.
    connection = connect(0, {
      onMessage: (msg) => onEvent(msg),
      onClose: () => schedule(open, baseMs),
    });
  }

  return { start: open, stop: () => connection?.close() };
}
