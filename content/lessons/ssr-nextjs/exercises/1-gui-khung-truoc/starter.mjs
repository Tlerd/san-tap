export async function streamPage({ head, tail, parts, write, deadline }) {
  // Bản SSR thường: chờ đủ mọi phần rồi mới ghi một lần.
  let html = head;
  for (const part of parts) {
    html += `<div id="${part.id}">${await part.load()}</div>`;
  }
  write(html + tail);
}
