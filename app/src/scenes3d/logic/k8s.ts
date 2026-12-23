/** Vòng reconcile rút gọn: mỗi nhịp, từng controller so trạng thái mong muốn với thực tế và sửa một bước. */
export type PodPhase = 'Pending' | 'Creating' | 'Running' | 'Terminating';
export type Pod = { id: number; node: number | null; phase: PodPhase; ready: boolean; age: number };
export type KNode = { id: number; alive: boolean; ready: boolean; downFor: number };
export type Cluster = { t: number; desired: number; nodes: KNode[]; pods: Pod[]; nextId: number; note: string; served: number; errors: number; target: number | null };

export const NODE_CAPACITY = 4;
const START_TICKS = 2;
/** Nhịp ví dụ. Mặc định của Kubernetes: khoảng 50 giây tới NotReady, rồi 5 phút mới đuổi pod. */
export const DETECT_TICKS = 2;
export const EVICT_TICKS = 4;

export function initCluster(desired = 3): Cluster {
  const nodes = [0, 1, 2].map((id) => ({ id, alive: true, ready: true, downFor: 0 }));
  const pods: Pod[] = Array.from({ length: desired }, (_, i) => ({ id: i + 1, node: i % 3, phase: 'Running', ready: true, age: 9 }));
  return { t: 0, desired, nodes, pods, nextId: desired + 1, note: 'Mong muốn và thực tế khớp nhau. Vòng reconcile vẫn so liên tục, nhưng không có gì để sửa.', served: 0, errors: 0, target: null };
}

const active = (c: Cluster) => c.pods.filter((p) => p.phase !== 'Terminating');
export const readyPods = (c: Cluster): Pod[] => c.pods.filter((p) => p.phase === 'Running' && p.ready);
export const podsOn = (c: Cluster, node: number): Pod[] => c.pods.filter((p) => p.node === node);
export const settled = (c: Cluster): boolean =>
  c.nodes.every((n) => n.alive === n.ready && (n.alive || n.downFor >= EVICT_TICKS)) &&
  active(c).length === c.desired &&
  c.pods.every((p) => (p.phase === 'Terminating' ? !c.nodes[p.node!].alive : p.phase === 'Running' ? p.ready : p.phase === 'Pending' && !hasRoom(c)));

function used(c: Cluster, node: number) {
  return c.pods.filter((p) => p.node === node && p.phase !== 'Terminating').length;
}
function hasRoom(c: Cluster) {
  return c.nodes.some((n) => n.ready && used(c, n.id) < NODE_CAPACITY);
}

export function reconcile(prev: Cluster): Cluster {
  const c: Cluster = { ...prev, t: prev.t + 1, target: null, nodes: prev.nodes.map((n) => ({ ...n })), pods: prev.pods.map((p) => ({ ...p, age: p.age + 1 })) };
  const notes: string[] = [];

  // Kubelet trên node còn sống: dọn pod đang dừng, khởi động pod được giao.
  c.pods = c.pods.filter((p) => !(p.phase === 'Terminating' && (p.node === null || c.nodes[p.node].alive) && p.age > 1));
  for (const p of c.pods) {
    if (p.phase !== 'Creating' || p.node === null || !c.nodes[p.node].alive) continue;
    if (p.age >= START_TICKS) {
      p.phase = 'Running';
      p.ready = true;
      notes.push(`Kubelet trên node ${p.node + 1} báo pod ${p.id} đã sẵn sàng, Service bắt đầu gửi traffic tới nó.`);
    }
  }

  // Node controller: chỉ biết node chết khi kubelet ngừng báo cáo.
  for (const n of c.nodes) {
    if (n.alive) {
      if (!n.ready) notes.push(`Node ${n.id + 1} báo cáo trở lại và nhận pod mới được.`);
      n.ready = true;
      n.downFor = 0;
      continue;
    }
    n.downFor++;
    if (n.downFor === DETECT_TICKS) {
      n.ready = false;
      for (const p of c.pods) if (p.node === n.id) p.ready = false;
      notes.push(`Node ${n.id + 1} ngừng báo cáo đủ lâu nên bị đánh dấu NotReady. Service bỏ các pod của nó ra.`);
    } else if (n.downFor === EVICT_TICKS) {
      let k = 0;
      for (const p of c.pods)
        if (p.node === n.id && p.phase !== 'Terminating') {
          p.phase = 'Terminating';
          p.ready = false;
          k++;
        }
      if (k) notes.push(`Hết thời gian chờ, ${k} pod trên node ${n.id + 1} bị đuổi.`);
    } else if (n.downFor < DETECT_TICKS) notes.push(`Node ${n.id + 1} đã chết nhưng control plane chưa biết. Request tới pod của nó bị lỗi.`);
  }

  // ReplicaSet controller: đếm và bù.
  const diff = c.desired - active(c).length;
  if (diff > 0) {
    for (let i = 0; i < diff; i++) c.pods.push({ id: c.nextId++, node: null, phase: 'Pending', ready: false, age: 0 });
    notes.push(`Controller đếm thấy thiếu ${diff} pod so với mong muốn ${c.desired}, nên tạo thêm.`);
  } else if (diff < 0) {
    const victims = active(c)
      .sort((a, b) => Number(a.ready) - Number(b.ready) || used(c, b.node ?? 0) - used(c, a.node ?? 0) || b.id - a.id)
      .slice(0, -diff);
    for (const v of victims) {
      v.phase = 'Terminating';
      v.ready = false;
      v.age = 0;
    }
    notes.push(`Controller đếm thấy thừa ${-diff} pod, nên dừng bớt.`);
  } else {
    // Scheduler: chọn node còn chỗ, ít pod nhất.
    let placed = 0;
    let stuck = 0;
    for (const p of c.pods) {
      if (p.phase !== 'Pending') continue;
      const best = c.nodes.filter((n) => n.ready && used(c, n.id) < NODE_CAPACITY).sort((a, b) => used(c, a.id) - used(c, b.id) || a.id - b.id)[0];
      if (!best) {
        stuck++;
        continue;
      }
      p.node = best.id;
      p.phase = 'Creating';
      p.age = 0;
      placed++;
    }
    if (placed) notes.push(`Scheduler chọn node ít pod nhất cho ${placed} pod mới. Kubelet ở đó sẽ khởi động container.`);
    if (stuck) notes.push(`${stuck} pod nằm chờ (Pending) vì không node nào còn chỗ.`);
  }

  // Service gửi một request mỗi nhịp, xoay vòng trên các pod nó tin là sẵn sàng.
  const eps = readyPods(c);
  if (eps.length) {
    const p = eps[c.t % eps.length];
    c.target = p.id;
    if (c.nodes[p.node!].alive) c.served++;
    else c.errors++;
  } else c.errors++;

  c.note = notes.length ? notes.join(' ') : active(c).length === c.desired ? 'Mong muốn và thực tế khớp nhau. Traffic chỉ đi tới pod đã sẵn sàng.' : 'Đang chờ kubelet khởi động container.';
  return c;
}

export const setReplicas = (c: Cluster, desired: number): Cluster => ({ ...c, desired, note: `Bạn ghi mong muốn mới vào API server: ${desired} pod. Chưa có pod nào thay đổi cho tới vòng so tiếp theo.` });

export function killPod(c: Cluster, id: number): Cluster {
  if (!c.pods.some((p) => p.id === id)) return c;
  return { ...c, pods: c.pods.filter((p) => p.id !== id), note: `Pod ${id} biến mất. Bản ghi mong muốn vẫn là ${c.desired}.` };
}

export const setNode = (c: Cluster, id: number, alive: boolean): Cluster => ({
  ...c,
  nodes: c.nodes.map((n) => (n.id === id ? { ...n, alive } : n)),
  note: alive ? `Node ${id + 1} bật lại.` : `Node ${id + 1} mất điện. Control plane chưa biết ngay.`,
});
