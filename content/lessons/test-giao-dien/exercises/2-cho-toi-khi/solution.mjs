export async function waitFor(check, { timeout = 1000, interval = 50, now, sleep }) {
  const deadline = now() + timeout;
  for (;;) {
    try {
      return await check();
    } catch (error) {
      const left = deadline - now();
      if (left <= 0) throw new Error(`timeout sau ${timeout} ms`, { cause: error });
      await sleep(Math.min(interval, left));
    }
  }
}
