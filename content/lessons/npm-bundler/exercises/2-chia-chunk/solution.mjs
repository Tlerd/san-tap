export function bundle(modules, entry) {
  function closure(start) {
    const seen = new Set();
    const order = [];
    (function visit(name) {
      if (seen.has(name)) return;
      if (!modules[name]) throw new Error(`không có module "${name}"`);
      seen.add(name);
      for (const dep of modules[name].imports ?? []) visit(dep);
      order.push(name);
    })(start);
    return order;
  }

  const main = closure(entry);
  const inMain = new Set(main);
  const chunks = new Map();
  const queue = [...main];
  while (queue.length) {
    for (const target of modules[queue.shift()].dynamic ?? []) {
      if (inMain.has(target) || chunks.has(target)) continue;
      const own = closure(target).filter((m) => !inMain.has(m));
      chunks.set(target, own);
      queue.push(...own);
    }
  }

  const count = new Map();
  for (const own of chunks.values()) for (const m of own) count.set(m, (count.get(m) ?? 0) + 1);
  const shared = [...count].filter(([, n]) => n > 1).map(([m]) => m);
  const lazy = Object.fromEntries([...chunks].map(([name, own]) => [name, own.filter((m) => count.get(m) === 1)]));
  return { main, lazy, shared };
}
