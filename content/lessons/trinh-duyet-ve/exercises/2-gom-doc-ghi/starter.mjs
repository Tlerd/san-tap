export function createScheduler(requestFrame) {
  return {
    measure(fn) {
      fn(); // chạy ngay: đọc và ghi xen kẽ
    },
    mutate(fn) {
      fn();
    },
  };
}
