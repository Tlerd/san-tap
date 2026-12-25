const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function render({ now, matches }) {
  const items = matches.map((m) => `<li>${escapeHtml(m.title)}: còn ${Math.floor((m.startAt - now) / 60000)} phút</li>`);
  return `<ul>${items.join('')}</ul>`;
}

export function serverDocument(state) {
  const json = JSON.stringify(state).replace(/</g, '\\u003c');
  return `<div id="root">${render(state)}</div><script type="application/json" id="state">${json}</script>`;
}

export function clientBoot(html) {
  const state = JSON.parse(html.match(/id="state">([\s\S]*?)<\/script>/)[1]);
  return { state, html: render(state) };
}
