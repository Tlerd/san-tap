export async function processInSlices(items, work, { budgetMs = 50, now, yieldToMain, signal }) {
  const results = [];
  let start = now();
  for (let i = 0; i < items.length; i++) {
    signal?.throwIfAborted();
    results.push(work(items[i]));
    if (i < items.length - 1 && now() - start >= budgetMs) {
      await yieldToMain();
      start = now();
    }
  }
  return results;
}
