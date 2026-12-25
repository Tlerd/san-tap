export function render({ matches }) {
  const items = matches.map((m) => `<li>${m.title}: còn ${Math.floor((m.startAt - Date.now()) / 60000)} phút</li>`);
  return `<ul>${items.join('')}</ul>`;
}

export function serverDocument(state) {
  return `<div id="root">${render(state)}</div><script type="application/json" id="state">${JSON.stringify(state)}</script>`;
}

export function clientBoot(html) {
  const state = JSON.parse(html.match(/id="state">([\s\S]*?)<\/script>/)[1]);
  return { state, html: render(state) };
}
