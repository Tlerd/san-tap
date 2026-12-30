/** Các tầng cache: trình duyệt, CDN, app, Redis, database. Giá và thời gian là số ví dụ. */
export type Mode = 'path' | 'key' | 'stampede' | 'redis';
export type Layer = 'browser' | 'cdn' | 'redis' | 'db';
export const TTL = { browser: 30, cdn: 60, redis: 120 };
/** Thời gian trả lời tuỳ tầng trả được. */
export const LATENCY: Record<Layer, number> = { browser: 1, cdn: 30, redis: 80, db: 380 };
export type Copy = { price: number; until: number };
export type KeyMode = 'path' | 'tier' | 'user';
export type Policy = 'allkeys-lru' | 'volatile-lru' | 'noeviction';
export type Entry = { key: string; ttl: boolean; used: number };

export type S = {
  mode: Mode;
  now: number;
  price: number;
  delOnWrite: boolean;
  browser: Copy | null;
  cdn: Copy | null;
  redis: Copy | null;
  dbReads: number;
  /** Tăng sau mỗi request, để vẽ gói tin. */
  req: number;
  answered: { by: Layer; price: number } | null;
  note: string;
  keyMode: KeyMode;
  pos: number;
  singleFlight: boolean;
  instances: number;
  expired: boolean;
  policy: Policy;
  slots: Entry[];
  tick: number;
  added: number;
  refused: boolean;
};

export const SLOTS = 6;
export const HOLD = 'giữ chỗ';
/** Cũ nhất đứng đầu: key giữ chỗ ghi trước và chưa ai đọc lại. */
const SEED: Entry[] = [
  { key: HOLD, ttl: true, used: 1 },
  { key: 'bảng top', ttl: false, used: 2 },
  { key: 'lịch T6', ttl: true, used: 3 },
  { key: 'lịch T7', ttl: true, used: 4 },
  { key: 'lịch CN', ttl: true, used: 5 },
];

export function init(props: Record<string, unknown> = {}): S {
  const mode = (['path', 'key', 'stampede', 'redis'] as const).find((m) => m === props.mode) ?? 'path';
  const policy = (['allkeys-lru', 'volatile-lru', 'noeviction'] as const).find((p) => p === props.policy) ?? 'allkeys-lru';
  const note = {
    path: 'Mọi tầng còn trống. Bấm “Gửi request” và xem nó đi tới đâu.',
    key: 'Hội viên trả 80k, khách thường 100k. Bấm Chạy: hội viên vào trước, khách vào sau.',
    stampede: 'Key nóng được đọc 2.000 lần mỗi giây, nạp lại mất 300ms. Cho nó hết hạn.',
    redis: 'Redis còn một chỗ trống. Ghi thêm key cache và xem ai bị đuổi.',
  }[mode];
  return {
    mode, note, now: 0, price: 99, delOnWrite: true, browser: null, cdn: null, redis: null, dbReads: 0, req: 0, answered: null,
    keyMode: 'path', pos: 0, singleFlight: false, instances: 6, expired: false, policy, slots: SEED, tick: SEED.length, added: 0, refused: false,
  };
}

const fresh = (c: Copy | null, now: number): c is Copy => !!c && c.until > now;
export const left = (c: Copy | null, now: number) => (fresh(c, now) ? c.until - now : 0);
const NAME: Record<Layer, string> = { browser: 'Cache trình duyệt', cdn: 'CDN', redis: 'Redis', db: 'Database' };

export function request(s: S): S {
  let { browser, cdn, redis, dbReads } = s;
  let by: Layer;
  let price: number;
  if (fresh(browser, s.now)) {
    by = 'browser';
    price = browser.price;
  } else if (fresh(cdn, s.now)) {
    by = 'cdn';
    price = cdn.price;
    // Bản lấy từ cache chung chỉ còn tươi phần thời gian còn lại.
    browser = { price, until: Math.min(cdn.until, s.now + TTL.browser) };
  } else {
    if (fresh(redis, s.now)) {
      by = 'redis';
      price = redis.price;
    } else {
      by = 'db';
      price = s.price;
      dbReads++;
      redis = { price, until: s.now + TTL.redis };
    }
    cdn = { price, until: s.now + TTL.cdn };
    browser = { price, until: s.now + TTL.browser };
  }
  const old = price !== s.price;
  const note = `${NAME[by]} trả lời sau ${LATENCY[by]}ms: ${price}k.${old ? ` Giá thật đã là ${s.price}k, khách đang thấy giá cũ.` : by === 'db' ? ' Mọi tầng đều miss, rồi được nạp trên đường về.' : ' Database không phải làm gì.'}`;
  return { ...s, browser, cdn, redis, dbReads, req: s.req + 1, answered: { by, price }, note };
}
export const wait = (s: S, sec = 40): S => ({ ...s, now: s.now + sec, answered: null, note: `Trôi qua ${sec} giây. Bản nào quá TTL thì không còn được dùng.` });
export const write = (s: S): S => {
  const price = s.price === 99 ? 149 : 99;
  return {
    ...s,
    price,
    redis: s.delOnWrite ? null : s.redis,
    answered: null,
    note: `Database ghi giá ${price}k. ${s.delOnWrite ? 'App xóa key Redis.' : 'App quên xóa key Redis.'} CDN và trình duyệt không hề biết.`,
  };
};
export const purge = (s: S): S => ({ ...s, cdn: null, note: 'Purge CDN. Bản trong trình duyệt của khách vẫn còn, vì purge không với tới đó.' });

/** Khóa cache của CDN: hội viên vào trước, khách thường vào sau. */
export function visits(keyMode: KeyMode) {
  if (keyMode === 'path') return { guest: 80, hit: true, keys: 200 * 14 };
  return { guest: 100, hit: false, keys: keyMode === 'tier' ? 200 * 14 * 3 : 200 * 14 * 50_000 };
}
export const KEY_STEPS = 2;
export function keyStep(s: S): S {
  const pos = Math.min(KEY_STEPS, s.pos + 1);
  if (pos === s.pos) return s;
  const v = visits(s.keyMode);
  const note =
    pos === 1
      ? 'Hội viên mở trang giá: CDN chưa có, hỏi origin, nhận 80k và giữ lại.'
      : s.keyMode === 'path'
        ? 'Khách thường cùng đường dẫn nên trúng cache của hội viên: thấy 80k. Đây là lộ dữ liệu.'
        : s.keyMode === 'tier'
          ? 'Khóa có hạng giá: khách thường là khóa khác, nhận đúng 100k. Khách thường sau đó sẽ trúng cache.'
          : 'Khóa có user_id: khách nhận đúng 100k, nhưng mỗi người một bản nên gần như không bao giờ trúng.';
  return { ...s, pos, note, req: s.req + 1, answered: { by: pos === 2 && v.hit ? 'cdn' : 'db', price: pos === 1 ? 80 : v.guest } };
}

export const RATE = 2000;
export const LOAD_MS = 300;
export const queries = (singleFlight: boolean, instances: number) => (singleFlight ? instances : (RATE * LOAD_MS) / 1000);
export const expire = (s: S): S => {
  const n = queries(s.singleFlight, s.instances);
  return {
    ...s,
    expired: true,
    req: s.req + 1,
    note: s.singleFlight
      ? `Single-flight: mỗi instance chỉ cho một request đi nạp, số còn lại chờ. Database nhận ${n} query.`
      : `Key hết hạn: trong 300ms nạp lại có ${n} request cùng thấy miss. Database nhận ${n} query giống hệt nhau.`,
  };
};

export function addKey(s: S): S {
  const tick = s.tick + 1;
  const entry: Entry = { key: `cache ${s.added + 1}`, ttl: true, used: tick };
  const done = { ...s, tick, added: s.added + 1, refused: false };
  if (s.slots.length < SLOTS) return { ...done, slots: [...s.slots, entry], note: `Ghi ${entry.key}: còn chỗ nên không ai bị đuổi. Bộ nhớ giờ đã đầy.` };
  if (s.policy === 'noeviction') return { ...s, refused: true, note: 'noeviction: bộ nhớ đầy, lệnh ghi nhận lỗi. Không key nào mất.' };
  const pool = s.slots.filter((e) => s.policy === 'allkeys-lru' || e.ttl);
  const out = pool.reduce((a, b) => (b.used < a.used ? b : a));
  return {
    ...done,
    slots: s.slots.map((e) => (e === out ? entry : e)),
    note: out.key === HOLD ? `Key giữ chỗ lâu chưa dùng nhất nên bị đuổi trước hạn. Người khác giữ được cùng khung giờ.` : `${s.policy} đuổi “${out.key}”, key lâu chưa dùng nhất trong nhóm được phép đuổi.`,
  };
}
export const touchHold = (s: S): S => {
  if (!s.slots.some((e) => e.key === HOLD)) return { ...s, note: 'Key giữ chỗ đã mất, đọc lại chỉ nhận rỗng.' };
  const tick = s.tick + 1;
  return { ...s, tick, slots: s.slots.map((e) => (e.key === HOLD ? { ...e, used: tick } : e)), note: 'Vừa đọc key giữ chỗ: nó thành key mới dùng, chậm bị đuổi hơn. Nhưng vẫn không an toàn.' };
};
