// Sửa hàm này: nó đang ghép theo vị trí.
export function reconcile(prev, elements, createState) {
  const instances = elements.map((el, i) => ({
    type: el.type,
    key: el.key ?? null,
    props: el.props,
    state: prev[i] ? prev[i].state : createState(el),
  }));
  return { instances, removed: prev.slice(elements.length) };
}
