export async function processInSlices(items, work, { budgetMs = 50, now, yieldToMain, signal }) {
  // Bản ngây thơ: một tác vụ dài.
  return items.map(work);
}
