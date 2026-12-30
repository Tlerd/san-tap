/** Đường đi của một đơn đặt sân: biến trong app, page cache, các trang flash của SSD, replica và backup. */
export const RECORDS = 6;
export const BLOCKS = 4;
export const PER_BLOCK = 4;
export const PAGES = BLOCKS * PER_BLOCK;

/** Một trang flash: đơn nào, bản thứ mấy, còn dùng hay đã cũ. */
export type Page = { id: number; ver: number; live: boolean };
export type Rec = { id: number; ver: number };
export type Cached = Rec & { dirty: boolean };
export type Flow = 'write' | 'fsync' | 'replica' | 'backup' | null;
export type Disk = {
  next: number;
  app: Rec[];
  cache: Cached[];
  pages: (Page | null)[];
  replica: Rec[];
  backup: Rec[];
  /** Đơn đã fsync, tức là đã hứa "đã lưu" với khách. */
  promised: number[];
  erases: number;
  flow: Flow;
  note: string;
  tone: 'court' | 'mark' | 'red';
};
export type Op = 'create' | 'write' | 'fsync' | 'update' | 'kill' | 'power' | 'delete' | 'fail' | 'backup' | 'restore' | 'gc';

export const initDisk = (): Disk => ({
  next: 1,
  app: [],
  cache: [],
  pages: Array<Page | null>(PAGES).fill(null),
  replica: [],
  backup: [],
  promised: [],
  erases: 0,
  flow: null,
  note: 'Chưa có đơn nào. Tạo một đơn rồi đưa nó đi từng chặng.',
  tone: 'mark',
});

export const onDisk = (s: Disk): Rec[] =>
  s.pages.filter((p): p is Page => !!p?.live).map((p) => ({ id: p.id, ver: p.ver })).sort((a, b) => a.id - b.id);
export const stale = (s: Disk): number => s.pages.filter((p) => p && !p.live).length;
/** Đơn đã hứa mà giờ không còn trên SSD chính. */
export const broken = (s: Disk): number => s.promised.filter((id) => !onDisk(s).some((r) => r.id === id)).length;

/** Dọn block nhiều trang cũ nhất: chép trang còn dùng sang chỗ khác rồi xóa cả block. */
export function collect(pages: (Page | null)[]): { pages: (Page | null)[]; block: number | null } {
  const dirt = Array.from({ length: BLOCKS }, (_, b) => pages.slice(b * PER_BLOCK, (b + 1) * PER_BLOCK).filter((p) => p && !p.live).length);
  const free = pages.map((p, i) => (p ? -1 : i)).filter((i) => i >= 0);
  const order = dirt.map((n, b) => ({ n, b })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
  for (const { b } of order) {
    const from = b * PER_BLOCK;
    const keep = pages.slice(from, from + PER_BLOCK).filter((p): p is Page => !!p?.live);
    const room = free.filter((i) => i < from || i >= from + PER_BLOCK);
    if (keep.length > room.length) continue;
    const out = [...pages];
    keep.forEach((p, k) => (out[room[k]] = p));
    for (let i = from; i < from + PER_BLOCK; i++) out[i] = null;
    return { pages: out, block: b };
  }
  return { pages, block: null };
}

/** Không ghi đè tại chỗ: bản mới sang trang trống, bản cũ thành rác. */
function program(s: Disk, rec: Rec): Disk {
  let pages = s.pages.map((p) => (p && p.id === rec.id && p.live ? { ...p, live: false } : p));
  let erases = s.erases;
  if (pages.every(Boolean)) {
    const g = collect(pages);
    if (g.block !== null) erases++;
    pages = g.pages;
  }
  const at = pages.findIndex((p) => !p);
  pages[at] = { ...rec, live: true };
  return { ...s, pages, erases };
}

const say = (s: Disk, note: string, tone: Disk['tone'] = 'court', flow: Flow = null): Disk => ({ ...s, note, tone, flow });
const merge = (list: Cached[], r: Cached): Cached[] => [...list.filter((x) => x.id !== r.id), r].sort((a, b) => a.id - b.id);

export function apply(s: Disk, op: Op, linux = false): Disk {
  const del = linux ? 'rm' : 'DELETE nhầm';
  switch (op) {
    case 'create':
      if (s.next > RECORDS) return say(s, 'Bàn đã đủ 6 đơn. Sửa đơn cũ hoặc làm lại.', 'mark');
      return say({ ...s, next: s.next + 1, app: [...s.app, { id: s.next, ver: 1 }] }, `Đơn ${s.next} mới nằm trong biến của app. Process chết là mất.`, 'mark');
    case 'write': {
      if (!s.app.length) return say(s, 'App không còn đơn nào chờ ghi. Tạo đơn trước.', 'mark');
      const cache = s.app.reduce((c, r) => merge(c, { ...r, dirty: true }), s.cache);
      return say({ ...s, app: [], cache }, 'write xong: đơn đã vào page cache của kernel, vẫn là RAM. Mất điện là mất.', 'mark', 'write');
    }
    case 'update': {
      const last = Math.max(0, ...s.cache.map((r) => r.id), ...onDisk(s).map((r) => r.id));
      if (!last) return say(s, 'Chưa có đơn nào đã write để sửa.', 'mark');
      const old = s.cache.find((r) => r.id === last) ?? onDisk(s).find((r) => r.id === last)!;
      return say({ ...s, cache: merge(s.cache, { id: last, ver: old.ver + 1, dirty: true }) }, `Sửa đơn ${last}: page cache giữ bản ${old.ver + 1}, SSD vẫn giữ bản cũ cho tới khi fsync.`, 'mark', 'write');
    }
    case 'fsync': {
      const todo = s.cache.filter((r) => r.dirty);
      if (!todo.length) return say(s, 'Page cache không còn gì chưa xuống ổ.', 'mark');
      let next = todo.reduce((d, r) => program(d, { id: r.id, ver: r.ver }), s);
      next = {
        ...next,
        cache: next.cache.map((r) => ({ ...r, dirty: false })),
        replica: onDisk(next),
        promised: [...new Set([...s.promised, ...todo.map((r) => r.id)])],
      };
      const extra = next.erases > s.erases ? ' SSD hết trang trống nên dọn một block trước.' : '';
      return say(next, `fsync xong: bản mới nằm ở trang trống trên SSD, replica nhận theo. Giờ mới được báo "đã lưu".${extra}`, 'court', 'fsync');
    }
    case 'kill': {
      const n = s.app.length;
      return say({ ...s, app: [] }, n ? `Process chết: mất ${n} đơn còn trong biến. Đơn đã write thì kernel vẫn giữ.` : 'Process chết, nhưng không có đơn nào chỉ nằm trong biến. Không mất gì.', n ? 'red' : 'court');
    }
    case 'power': {
      const gone = new Set([...s.app.map((r) => r.id), ...s.cache.filter((r) => r.dirty).map((r) => r.id)]);
      return say({ ...s, app: [], cache: [] }, gone.size ? `Mất điện: RAM sạch trơn. ${gone.size} đơn chưa fsync mất bản mới. Đơn đã fsync còn nguyên trên SSD.` : 'Mất điện: RAM sạch trơn, nhưng mọi thứ đã fsync nên SSD còn đủ.', gone.size ? 'red' : 'court');
    }
    case 'delete': {
      if (!onDisk(s).length && !s.cache.length) return say(s, 'Chưa có gì để xóa.', 'mark');
      const pages = s.pages.map((p) => (p ? { ...p, live: false } : p));
      return say({ ...s, pages, app: [], cache: [], replica: [] }, `${del}: SSD và replica cùng mất dữ liệu ngay. Replica không phải backup.`, 'red', 'replica');
    }
    case 'fail':
      return say({ ...s, pages: Array<Page | null>(PAGES).fill(null), app: [], cache: [] }, 'SSD hỏng, thay ổ mới trống. Còn bản trên replica và bản backup.', 'red');
    case 'backup': {
      const snap = onDisk(s);
      if (!snap.length) return say(s, 'SSD chưa có gì để sao lưu. fsync trước.', 'mark');
      return say({ ...s, backup: snap }, `Sao lưu ${snap.length} đơn sang ổ rời. Thay đổi sau lúc này chưa nằm trong backup.`, 'court', 'backup');
    }
    case 'restore': {
      if (!s.backup.length) return say(s, 'Chưa có bản backup nào. Đã muộn để sao lưu.', 'red');
      const empty: Disk = { ...s, pages: Array<Page | null>(PAGES).fill(null), app: [], cache: [] };
      const next = s.backup.reduce(program, empty);
      const gone = broken(next);
      return say({ ...next, replica: onDisk(next) }, gone ? `Khôi phục được ${s.backup.length} đơn. ${gone} đơn tạo sau lần backup thì mất: đó là RPO.` : `Khôi phục đủ ${s.backup.length} đơn từ backup.`, gone ? 'mark' : 'court', 'backup');
    }
    case 'gc': {
      const g = collect(s.pages);
      if (g.block === null) return say(s, 'Chưa có trang rác nào để dọn. Sửa một đơn rồi fsync.', 'mark');
      return say({ ...s, pages: g.pages, erases: s.erases + 1 }, `Dọn block ${g.block + 1}: chép trang còn dùng đi chỗ khác, rồi xóa cả block một lần.`);
    }
  }
}
