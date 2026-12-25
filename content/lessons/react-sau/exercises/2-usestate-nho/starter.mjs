// Sửa hàm này: nó đổi state ngay và render sau mỗi lần set.
export function mount(component) {
  const root = { view: null, renders: 0, flush() {} };
  let value;
  let started = false;
  function useState(initial) {
    if (!started) {
      started = true;
      value = initial;
    }
    const set = (next) => {
      value = next;
      render();
    };
    return [value, set];
  }
  function render() {
    root.renders++;
    root.view = component(useState);
  }
  render();
  return root;
}
