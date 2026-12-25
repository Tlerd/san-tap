export function dispatch(target, type) {
  // TODO: chốt đường đi, lượt capture, lượt bubble
  return { type, target };
}

export function delegate(container, key, handler) {
  return (event) => {
    // TODO: tìm node có data[key]
  };
}
