// Sửa hàm này: nó chỉ thử một lần.
export async function waitFor(check, { timeout = 1000, interval = 50, now, sleep }) {
  await sleep(timeout);
  return check();
}
