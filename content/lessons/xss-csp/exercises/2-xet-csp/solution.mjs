export function allows(sources, script, pageOrigin) {
  const dynamic = sources.includes("'strict-dynamic'");
  const hasNonce = sources.some((s) => s.startsWith("'nonce-"));
  const unsafeInline = sources.includes("'unsafe-inline'") && !hasNonce && !dynamic;
  if (script.kind === 'attr') return unsafeInline;
  if (script.nonce && sources.includes(`'nonce-${script.nonce}'`)) return true;
  if (script.kind === 'inline') return unsafeInline;
  if (dynamic) return script.insertedBy === 'trusted';
  const origin = new URL(script.url, pageOrigin).origin;
  return sources.some((s) => (s === "'self'" ? origin === pageOrigin : s.startsWith('https://') && new URL(s).origin === origin));
}
