export function mount(component) {
  const hooks = [];
  let index = 0;

  function useState(initial) {
    let hook = hooks[index];
    if (!hook) {
      hook = { value: initial, queue: [] };
      hook.set = (next) => hook.queue.push(next);
      hooks[index] = hook;
    }
    index++;
    return [hook.value, hook.set];
  }

  function render() {
    index = 0;
    root.renders++;
    root.view = component(useState);
  }

  function flush() {
    let changed = false;
    for (const hook of hooks) {
      const before = hook.value;
      for (const u of hook.queue) hook.value = typeof u === 'function' ? u(hook.value) : u;
      hook.queue = [];
      if (!Object.is(before, hook.value)) changed = true;
    }
    if (changed) render();
  }

  const root = { view: null, renders: 0, flush };
  render();
  return root;
}
