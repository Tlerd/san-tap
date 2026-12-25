// Sửa đồng hồ này: nó không quan tâm tới hạn.
export function createClock() {
  let time = 0;
  let queue = [];
  return {
    now: () => time,
    setTimeout: (fn) => queue.push(fn),
    clearTimeout: () => {},
    advance(ms) {
      time += ms;
      for (const fn of queue) fn();
      queue = [];
    },
  };
}
