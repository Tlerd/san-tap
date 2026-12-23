/** Cân bằng tải theo nhịp. Một nhịp là 100 ms trong ví dụ này. */
export type Algo = 'rr' | 'least';
export type Req = { id: number; born: number };
export type Server = { id: number; alive: boolean; inRotation: boolean; slow: boolean; queue: Req[]; credit: number; failed: number };
export type LB = { t: number; servers: Server[]; rate: number; algo: Algo; health: boolean; next: number; seq: number; acc: number; served: number; errors: number; waits: number[]; note: string; lastSent: { req: number; server: number | null }[] };

export const QUEUE_LIMIT = 10;
/** Mỗi server khoẻ xử lý 1 request mỗi nhịp, server chậm 1 request mỗi 4 nhịp. */
export const speedOf = (s: Server): number => (s.slow ? 0.25 : 1);
export const HEALTH_FAILS = 3;

const mk = (id: number): Server => ({ id, alive: true, inRotation: true, slow: false, queue: [], credit: 0, failed: 0 });
export const initLB = (n = 3, rate = 2): LB => ({ t: 0, servers: Array.from({ length: n }, (_, i) => mk(i)), rate, algo: 'rr', health: true, next: 0, seq: 1, acc: 0, served: 0, errors: 0, waits: [], note: 'Bấm "Chạy" để request bắt đầu tới.', lastSent: [] });

export function choose(lb: LB): number | null {
  const pool = lb.servers.filter((s) => s.inRotation);
  if (!pool.length) return null;
  if (lb.algo === 'rr') return pool[lb.next % pool.length].id;
  // Hoà thì xoay vòng, để không dồn hết vào server đầu.
  const min = Math.min(...pool.map((s) => s.queue.length));
  const tie = pool.filter((s) => s.queue.length === min);
  return tie[lb.next % tie.length].id;
}

export function step(prev: LB): LB {
  const lb: LB = { ...prev, t: prev.t + 1, waits: [...prev.waits], lastSent: [], servers: prev.servers.map((s) => ({ ...s, queue: [...s.queue] })) };
  const notes: string[] = [];

  for (const s of lb.servers) {
    if (!s.alive) {
      lb.errors += s.queue.length;
      s.queue = [];
    }
    if (!lb.health) continue;
    if (s.alive) {
      if (!s.inRotation) notes.push(`Server ${s.id + 1} trả lời health check, nên được đưa lại vào danh sách.`);
      s.failed = 0;
      s.inRotation = true;
    } else if (s.inRotation && ++s.failed >= HEALTH_FAILS) {
      s.inRotation = false;
      notes.push(`Server ${s.id + 1} trượt ${HEALTH_FAILS} lần health check, nên load balancer ngừng gửi tới nó.`);
    }
  }

  lb.acc += lb.rate;
  let lost = 0;
  let full = 0;
  while (lb.acc >= 1 - 1e-9) {
    lb.acc -= 1;
    const id = lb.seq++;
    const to = choose(lb);
    lb.next++;
    lb.lastSent.push({ req: id, server: to });
    const s = to === null ? null : lb.servers[to];
    if (!s || !s.alive) {
      lb.errors++;
      lost++;
    } else if (s.queue.length >= QUEUE_LIMIT) {
      lb.errors++;
      full++;
    } else s.queue.push({ id, born: lb.t });
  }

  for (const s of lb.servers) {
    if (!s.alive) continue;
    s.credit = s.queue.length ? s.credit + speedOf(s) : 0;
    while (s.credit >= 1 && s.queue.length) {
      s.credit -= 1;
      const r = s.queue.shift()!;
      lb.served++;
      lb.waits.push(lb.t - r.born);
    }
  }
  if (lb.waits.length > 60) lb.waits = lb.waits.slice(-60);

  const longest = [...lb.servers].sort((a, b) => b.queue.length - a.queue.length)[0];
  const cap = lb.servers.filter((s) => s.alive && s.inRotation).reduce((a, s) => a + speedOf(s), 0);
  if (lost) notes.push(lb.health ? 'Request vừa rơi vào server đã chết. Health check cần vài lần trượt mới kết luận.' : 'Không có health check, nên load balancer vẫn gửi đều vào server đã chết và người dùng nhận lỗi.');
  if (full) notes.push(`Hàng của server ${longest.id + 1} đầy (${QUEUE_LIMIT}), request mới bị từ chối.`);
  if (!notes.length) {
    if (lb.rate > cap) notes.push(`Request tới ${lb.rate}/nhịp, nhanh hơn sức xử lý ${cap}/nhịp. Hàng chờ chỉ dài thêm, đổi thuật toán không cứu được.`);
    else if (longest.queue.length >= 3) notes.push(lb.algo === 'rr' ? `Round robin chia đều số request, không nhìn hàng chờ. Vì vậy server ${longest.id + 1} bị dồn.` : `Server ${longest.id + 1} đang có hàng dài nhất, nên request mới đi sang server khác.`);
    else notes.push('Các hàng đều ngắn. Sức xử lý đủ cho lượng request tới.');
  }
  lb.note = notes.join(' ');
  return lb;
}

export const waiting = (lb: LB): number => lb.servers.reduce((a, s) => a + s.queue.length, 0);
export function p95(waits: number[]): number {
  if (!waits.length) return 0;
  const a = [...waits].sort((x, y) => x - y);
  return a[Math.min(a.length - 1, Math.ceil(a.length * 0.95) - 1)];
}
export function setServers(lb: LB, n: number): LB {
  const servers = lb.servers.slice(0, n);
  while (servers.length < n) servers.push(mk(servers.length));
  return { ...lb, servers, note: `Bây giờ có ${n} server.` };
}
export const patchServer = (lb: LB, id: number, p: Partial<Server>): LB => ({ ...lb, servers: lb.servers.map((s) => (s.id === id ? { ...s, ...p } : s)) });
export function setHealth(lb: LB, health: boolean): LB {
  // Tắt health check: load balancer không còn căn cứ để loại ai.
  return { ...lb, health, servers: lb.servers.map((s) => (health ? s : { ...s, inRotation: true, failed: 0 })) };
}
