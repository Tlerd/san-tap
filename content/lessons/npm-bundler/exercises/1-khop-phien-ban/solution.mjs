const parse = (v) => v.split('.').map(Number);

function compare(a, b) {
  const x = parse(a);
  const y = parse(b);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}

function ceiling(base, op) {
  const n = parse(base);
  const at = op === '~' ? 1 : n[0] > 0 ? 0 : n[1] > 0 ? 1 : 2;
  return n.map((x, i) => (i < at ? x : i === at ? x + 1 : 0)).join('.');
}

function test(version, condition) {
  if (condition === '*') return true;
  const [, op, base] = /^(\^|~|>=|<=|>|<)?(.+)$/.exec(condition);
  const c = compare(version, base);
  if (op === '^' || op === '~') return c >= 0 && compare(version, ceiling(base, op)) < 0;
  if (op === '>=') return c >= 0;
  if (op === '<=') return c <= 0;
  if (op === '>') return c > 0;
  if (op === '<') return c < 0;
  return c === 0;
}

export function satisfies(version, range) {
  if (version.includes('-')) return version === range;
  return range.split('||').some((part) => part.trim().split(/\s+/).every((c) => test(version, c)));
}

export function maxSatisfying(versions, range) {
  return versions.filter((v) => satisfies(v, range)).toSorted(compare).at(-1) ?? null;
}
