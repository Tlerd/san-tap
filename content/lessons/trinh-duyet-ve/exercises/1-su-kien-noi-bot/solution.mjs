export function dispatch(target, type) {
  const path = [];
  for (let n = target; n; n = n.parent) path.push(n);
  let stopped = false;
  const event = { type, target, currentTarget: null, stopPropagation: () => (stopped = true) };
  const visit = (node, capture) => {
    if (stopped) return;
    event.currentTarget = node;
    for (const l of [...node.listeners]) if (l.type === type && !!l.capture === capture) l.fn(event);
  };
  for (let i = path.length - 1; i >= 0; i--) visit(path[i], true);
  for (const node of path) visit(node, false);
  return event;
}

export function delegate(container, key, handler) {
  return (event) => {
    for (let n = event.target; n; n = n.parent) {
      if (key in n.data) return handler(n.data[key], n);
      if (n === container) return;
    }
  };
}
