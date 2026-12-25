// Sửa hai hàm này.
export function satisfies(version, range) {
  if (range.startsWith('^')) return version.split('.')[0] === range.slice(1).split('.')[0] && version >= range.slice(1);
  return version === range;
}

export function maxSatisfying(versions, range) {
  return versions.filter((v) => satisfies(v, range)).sort().at(-1) ?? null;
}
