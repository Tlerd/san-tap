export type Who = 'owner' | 'group' | 'others' | 'root';
export type Action = 'r' | 'w' | 'x';
export const USERS = [
  { id: 'lan', label: 'lan (chủ file)', groups: ['dev'] },
  { id: 'minh', label: 'minh (nhóm dev)', groups: ['dev'] },
  { id: 'khach', label: 'khach (người khác)', groups: ['khach'] },
  { id: 'root', label: 'root', groups: ['root'] },
] as const;
export type UserId = (typeof USERS)[number]['id'];
export const FILE = { owner: 'lan', group: 'dev' };

const SHIFT = { owner: 6, group: 3, others: 0 };
const BIT = { r: 4, w: 2, x: 1 };

export const bit = (cls: 'owner' | 'group' | 'others', a: Action) => BIT[a] << SHIFT[cls];
export const octal = (mode: number) => mode.toString(8).padStart(3, '0');
export const symbolic = (mode: number) =>
  (['owner', 'group', 'others'] as const).map((c) => (['r', 'w', 'x'] as const).map((a) => (mode & bit(c, a) ? a : '-')).join('')).join('');

/** The kernel picks exactly one class, the first that matches, and never falls through to the next. */
export function classOf(user: UserId): Who {
  if (user === 'root') return 'root';
  if (user === FILE.owner) return 'owner';
  return (USERS.find((u) => u.id === user)!.groups as readonly string[]).includes(FILE.group) ? 'group' : 'others';
}

export function check(mode: number, user: UserId, action: Action, dir: boolean): { ok: boolean; cls: Who } {
  const cls = classOf(user);
  // root skips the bits, except that executing a regular file needs at least one x bit.
  if (cls === 'root') return { cls, ok: action !== 'x' || dir || (mode & 0o111) !== 0 };
  return { cls, ok: (mode & bit(cls, action)) !== 0 };
}
