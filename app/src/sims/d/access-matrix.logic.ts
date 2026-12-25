export type Role = 'khách' | 'nhân viên' | 'chủ sân' | 'admin';
export const USERS = [
  { id: 'an', name: 'An', role: 'khách' as Role, venue: null },
  { id: 'dung', name: 'Dũng', role: 'nhân viên' as Role, venue: 'A' },
  { id: 'binh', name: 'Bình', role: 'chủ sân' as Role, venue: 'A' },
  { id: 'chi', name: 'Chi', role: 'chủ sân' as Role, venue: 'B' },
  { id: 'quan', name: 'Quân', role: 'admin' as Role, venue: null },
];
export const OBJECTS = [
  { id: 'b1', name: 'Đơn 1', customer: 'an', venue: 'A', played: false },
  { id: 'b2', name: 'Đơn 2', customer: 'ha', venue: 'B', played: false },
  { id: 'b3', name: 'Đơn 3', customer: 'an', venue: 'A', played: true },
];
export const ACTIONS = [
  { id: 'view', name: 'Xem' },
  { id: 'cancel', name: 'Hủy' },
  { id: 'refund', name: 'Hoàn tiền' },
];
const ROLE_ACTIONS: Record<Role, string[]> = { khách: ['view', 'cancel'], 'nhân viên': ['view', 'cancel'], 'chủ sân': ['view', 'cancel', 'refund'], admin: ['view', 'cancel', 'refund'] };

/** `abac` is the rule the product wants; the other two show what a weaker check would answer. */
export function check(userId: string, objectId: string, action: string) {
  const u = USERS.find((x) => x.id === userId)!;
  const o = OBJECTS.find((x) => x.id === objectId)!;
  const rbac = ROLE_ACTIONS[u.role].includes(action);
  const related = u.role === 'admin' || (u.role === 'khách' ? o.customer === u.id : o.venue === u.venue);
  const owner = rbac && related;
  const abac = owner && (action === 'view' || !o.played);
  return { rbac, owner, abac };
}

export const allCells = () => USERS.flatMap((u) => OBJECTS.flatMap((o) => ACTIONS.map((a) => `${u.id}|${o.id}|${a.id}`)));

/** A wrong implementation is caught when at least one tested cell expects another answer than it gives. */
export function coverage(tested: string[]) {
  const set = [...new Set(tested)].map((k) => {
    const [u, o, a] = k.split('|');
    return check(u, o, a);
  });
  return { done: set.length, total: allCells().length, denied: set.filter((v) => !v.abac).length, catchesRbac: set.some((v) => v.rbac !== v.abac), catchesOwner: set.some((v) => v.owner !== v.abac) };
}
