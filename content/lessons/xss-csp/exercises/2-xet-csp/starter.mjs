export function allows(sources, script, pageOrigin) {
  if (sources.includes("'unsafe-inline'") && script.kind !== 'external') return true;
  if (script.nonce && sources.includes(`'nonce-${script.nonce}'`)) return true;
  if (script.kind === 'external' && sources.includes("'self'")) return new URL(script.url, pageOrigin).origin === pageOrigin;
  return false;
}
