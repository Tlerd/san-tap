const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ENTITIES[c]);
}

export function safeUrl(s) {
  try {
    const u = new URL(s);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null;
  } catch {
    return null;
  }
}

export function renderReview({ author, body, website }) {
  const url = safeUrl(website);
  const link = url ? `<a href="${escapeHtml(url)}">Website</a>` : '';
  return `<article><h3>${escapeHtml(author)}</h3><p>${escapeHtml(body)}</p>${link}</article>`;
}
