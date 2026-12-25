// Sửa hàm này: nó gửi mọi việc cùng lúc.
export async function settleLimited(items, limit, work) {
  return Promise.all(items.map((item) => work(item)));
}
