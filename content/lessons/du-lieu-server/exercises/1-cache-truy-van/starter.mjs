export function createQueryCache({ fetcher, now, staleMs }) {
  const data = new Map();

  return {
    read(key) {
      // Bản ngây thơ: tải một lần rồi giữ mãi, không gộp request.
      const refreshing = data.has(key) ? null : fetcher(key).then((d) => (data.set(key, d), d));
      return { data: data.get(key), refreshing };
    },
    peek(key) {
      return data.get(key);
    },
    invalidate(prefix) {
      // TODO
    },
  };
}
