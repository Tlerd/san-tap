// Sửa hai hàm này.
export function specificity(selector) {
  const ids = selector.split('#').length - 1;
  const classes = selector.split('.').length - 1;
  return [ids, classes, 0];
}

export function winner(decls, layers = []) {
  return decls.at(-1);
}
