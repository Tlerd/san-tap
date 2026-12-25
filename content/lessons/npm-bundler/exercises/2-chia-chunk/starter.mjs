// Sửa hàm này: nó gom tất cả vào một file.
export function bundle(modules, entry) {
  return { main: Object.keys(modules), lazy: {}, shared: [] };
}
