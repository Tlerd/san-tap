/** Các lớp quanh dữ liệu đặt sân, từ ngoài vào trong. */
export const LAYERS = ['edge', 'tls', 'authn', 'authz', 'input', 'params', 'rights', 'backup'] as const;
export type Guard = (typeof LAYERS)[number];

export const EVENTS = ['flood', 'sniff', 'stolen', 'others', 'hostile', 'drop', 'lost'] as const;
export type Attack = (typeof EVENTS)[number];

/** Lớp nào xử lý được sự kiện nào. */
const HANDLES: Record<Attack, Guard[]> = {
  flood: ['edge'],
  sniff: ['tls'],
  stolen: ['authn'],
  others: ['authz'],
  hostile: ['input', 'params'],
  drop: ['rights'],
  lost: ['backup'],
};

export type Outcome = { kind: 'stopped' | 'restored'; at: Guard } | { kind: 'through' };

export function send(event: Attack, on: ReadonlySet<Guard>): Outcome {
  const at = HANDLES[event].find((g) => on.has(g));
  if (!at) return { kind: 'through' };
  return { kind: event === 'lost' ? 'restored' : 'stopped', at };
}
