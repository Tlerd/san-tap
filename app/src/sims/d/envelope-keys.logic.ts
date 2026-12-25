export type KeyId = 'K1' | 'K2';
export type State = {
  master: number;
  keys: { id: KeyId; owner: string; version: number; wrappedBy: number }[];
  records: { id: number; key: KeyId; version: number }[];
  work: { rewrapped: number; reencrypted: number };
};
export type Theft = 'db' | 'db+dek' | 'db+master';

const NONE = { rewrapped: 0, reencrypted: 0 };
export const create = (): State => ({
  master: 1,
  keys: [
    { id: 'K1', owner: 'Sân A', version: 1, wrappedBy: 1 },
    { id: 'K2', owner: 'Sân B', version: 1, wrappedBy: 1 },
  ],
  records: ([['K1', 1], ['K1', 2], ['K2', 3], ['K1', 4], ['K2', 5]] as const).map(([key, id]) => ({ id, key, version: 1 })),
  work: NONE,
});

export function encrypt(s: State, key: KeyId): State {
  const version = s.keys.find((k) => k.id === key)!.version;
  return { ...s, records: [...s.records, { id: s.records.length + 1, key, version }], work: NONE };
}

export const rotateMaster = (s: State): State => ({
  ...s,
  master: s.master + 1,
  keys: s.keys.map((k) => ({ ...k, wrappedBy: s.master + 1 })),
  work: { rewrapped: s.keys.length, reencrypted: 0 },
});

export const rotateData = (s: State, key: KeyId): State => {
  const version = s.keys.find((k) => k.id === key)!.version + 1;
  return {
    ...s,
    keys: s.keys.map((k) => (k.id === key ? { ...k, version } : k)),
    records: s.records.map((r) => (r.key === key ? { ...r, version } : r)),
    work: { rewrapped: 1, reencrypted: s.records.filter((r) => r.key === key).length },
  };
};

/** Records a thief can read from a copy of the database taken now. `stolenVersion` is the version of K1 they hold. */
export function readable(s: State, theft: Theft, stolenVersion: number) {
  if (theft === 'db') return [];
  if (theft === 'db+master') return s.records;
  return s.records.filter((r) => r.key === 'K1' && r.version === stolenVersion);
}
