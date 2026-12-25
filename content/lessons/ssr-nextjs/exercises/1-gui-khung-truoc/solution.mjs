const FAILED = '<p>Chưa tải được</p>';

export async function streamPage({ head, tail, parts, write, deadline }) {
  write(head + parts.map((p) => `<div id="${p.id}">${p.fallback}</div>`).join(''));
  const late = deadline.then(() => FAILED);
  await Promise.all(
    parts.map((part) =>
      Promise.race([part.load(), late])
        .catch(() => FAILED)
        .then((html) => write(`<template data-for="${part.id}">${html}</template>`)),
    ),
  );
  write(tail);
}
