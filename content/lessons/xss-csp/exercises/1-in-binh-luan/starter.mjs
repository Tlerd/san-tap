export function escapeHtml(s) {
  return s.replace(/<script>/g, '');
}

export function safeUrl(s) {
  return s.startsWith('javascript:') ? null : s;
}

export function renderReview({ author, body, website }) {
  return `<article><h3>${author}</h3><p>${escapeHtml(body)}</p><a href="${website}">Website</a></article>`;
}
