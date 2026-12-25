const identity = (key, index) => (key === null || key === undefined ? `i:${index}` : `k:${key}`);

export function reconcile(prev, elements, createState) {
  const old = new Map(prev.map((inst, i) => [identity(inst.key, i), inst]));
  const seen = new Set();
  const kept = new Set();
  const instances = elements.map((el, i) => {
    const id = identity(el.key, i);
    if (seen.has(id)) throw new Error(`trùng key: ${el.key}`);
    seen.add(id);
    const match = old.get(id);
    const keep = match !== undefined && match.type === el.type;
    if (keep) kept.add(match);
    return { type: el.type, key: el.key ?? null, props: el.props, state: keep ? match.state : createState(el) };
  });
  return { instances, removed: prev.filter((inst) => !kept.has(inst)) };
}
