export function createOutbox({ storage, send, newKey }) {
  const queue = [];

  return {
    add(command) {
      queue.push(command);
    },
    async flush() {
      // Bản ngây thơ: không lưu, khóa mới mỗi lần gửi.
      for (const command of queue.splice(0)) {
        await send({ key: newKey(), command }).catch(() => queue.push(command));
      }
    },
    pending: () => queue.map((command) => ({ command })),
    failed: () => [],
  };
}
