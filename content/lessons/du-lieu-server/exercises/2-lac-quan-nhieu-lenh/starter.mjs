export function createFavorites({ initial, send }) {
  let shown = new Set(initial);
  let lastError = null;

  return {
    toggle(courtId) {
      // Bản ngây thơ: chụp ảnh cũ rồi gán lại khi lỗi.
      const before = new Set(shown);
      const on = !shown.has(courtId);
      on ? shown.add(courtId) : shown.delete(courtId);
      return send({ courtId, on }).then(
        () => {},
        (e) => {
          shown = before;
          lastError = e.message;
        },
      );
    },
    view: () => [...shown].sort(),
    pending: () => 0,
    error: () => lastError,
  };
}
