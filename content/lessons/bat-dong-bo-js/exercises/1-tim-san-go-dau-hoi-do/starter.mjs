// Sửa hàm này.
export function createSearch({ search, onResult, onError, delay, timers }) {
  return {
    type(text) {
      timers.setTimeout(async () => {
        onResult(text, await search(text, {}));
      }, delay);
    },
    stop() {},
  };
}
