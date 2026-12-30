/** Pure math for signal-flow polylines: segment chaining, arc-length sampling, pulse layout. */

export type Vec3 = { x: number; y: number; z: number };

const dist = (a: Vec3, b: Vec3) => Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
const near = (a: Vec3, b: Vec3, eps = 1e-4) => dist(a, b) <= eps;

/**
 * Reconstructs an ordered polyline from pairs of line-segment endpoints (glTF LINES).
 * Handles already-ordered segments as well as reordered or reversed pairs.
 */
export function chainSegments(segments: [Vec3, Vec3][]): Vec3[] {
  const usable = segments.filter(([a, b]) => !near(a, b));
  if (usable.length === 0) return [];
  if (usable.length === 1) return [usable[0][0], usable[0][1]];

  // Fast path: segments already chained in order.
  let ordered = true;
  for (let i = 1; i < usable.length; i++) {
    if (!near(usable[i - 1][1], usable[i][0])) {
      ordered = false;
      break;
    }
  }
  if (ordered) {
    const out: Vec3[] = [usable[0][0]];
    for (const [, b] of usable) out.push(b);
    return out;
  }

  // General path: greedily extend head/tail to reconstruct the continuous polyline.
  const used = new Array<boolean>(usable.length).fill(false);
  const chain: Vec3[] = [usable[0][0], usable[0][1]];
  used[0] = true;

  let progress = true;
  while (progress) {
    progress = false;
    const tail = chain[chain.length - 1];
    for (let i = 0; i < usable.length; i++) {
      if (used[i]) continue;
      const [a, b] = usable[i];
      if (near(tail, a)) {
        chain.push(b);
        used[i] = true;
        progress = true;
        break;
      }
      if (near(tail, b)) {
        chain.push(a);
        used[i] = true;
        progress = true;
        break;
      }
    }
    if (progress) continue;
    const head = chain[0];
    for (let i = 0; i < usable.length; i++) {
      if (used[i]) continue;
      const [a, b] = usable[i];
      if (near(head, b)) {
        chain.unshift(a);
        used[i] = true;
        progress = true;
        break;
      }
      if (near(head, a)) {
        chain.unshift(b);
        used[i] = true;
        progress = true;
        break;
      }
    }
  }
  return chain;
}

export type Polyline = {
  points: Vec3[];
  /** Cumulative arc length at each vertex, starting at 0. */
  cumLen: number[];
  total: number;
};

export function buildPolyline(points: Vec3[]): Polyline {
  const clean: Vec3[] = [];
  for (const p of points) {
    if (clean.length === 0 || !near(clean[clean.length - 1], p)) clean.push(p);
  }
  const cumLen = [0];
  let total = 0;
  for (let i = 1; i < clean.length; i++) {
    total += dist(clean[i - 1], clean[i]);
    cumLen.push(total);
  }
  return { points: clean, cumLen, total };
}

export type Sample = { pos: Vec3; dir: Vec3 };

/** Samples position and unit tangent at normalized distance u in [0, 1]. */
export function samplePolyline(line: Polyline, u: number): Sample {
  if (line.points.length === 0) return { pos: { x: 0, y: 0, z: 0 }, dir: { x: 0, y: 0, z: 1 } };
  if (line.points.length === 1 || line.total <= 1e-6) {
    return { pos: { ...line.points[0] }, dir: { x: 0, y: 0, z: 1 } };
  }
  const t = Math.max(0, Math.min(1, u)) * line.total;
  let lo = 0;
  let hi = line.cumLen.length - 2;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (line.cumLen[mid] <= t) lo = mid;
    else hi = mid - 1;
  }
  const a = line.points[lo];
  const b = line.points[lo + 1];
  const segLen = Math.max(1e-6, line.cumLen[lo + 1] - line.cumLen[lo]);
  const k = Math.max(0, Math.min(1, (t - line.cumLen[lo]) / segLen));
  return {
    pos: {
      x: a.x + (b.x - a.x) * k,
      y: a.y + (b.y - a.y) * k,
      z: a.z + (b.z - a.z) * k,
    },
    dir: {
      x: (b.x - a.x) / segLen,
      y: (b.y - a.y) / segLen,
      z: (b.z - a.z) / segLen,
    },
  };
}

/** Extracts part id from a glTF node name like `part:cpu` or `part:core.001`. */
export function partIdFromName(name: string | undefined): string | null {
  if (!name || !name.startsWith('part:')) return null;
  const id = name.slice(5).replace(/\.\d+$/, '');
  return id || null;
}

/** Parses `flow:<channel>:<n>` into `{ channel, index }`, or null. */
export function parseFlowName(name: string | undefined): { channel: string; index: number } | null {
  if (!name || !name.startsWith('flow:')) return null;
  const rest = name.slice(5);
  const sep = rest.lastIndexOf(':');
  if (sep <= 0) return null;
  const channel = rest.slice(0, sep);
  const index = Number(rest.slice(sep + 1));
  if (!Number.isFinite(index)) return null;
  return { channel, index };
}

export type BoardChannel = 'mem' | 'pcie-gpu' | 'pcie-ssd' | 'net' | 'power';
export type ChannelProfile = { on: boolean; speed: number; lanes: number };

/** Tốc độ và số làn hoạt động trên bo mạch theo loại việc và số nhân. */
export function boardFlowProfile(
  flowsOn: boolean,
  work: 'cpu' | 'io',
  cores: 1 | 2 | 4,
): Record<BoardChannel, ChannelProfile> {
  if (!flowsOn) {
    return {
      mem: { on: false, speed: 0, lanes: 0 },
      'pcie-gpu': { on: false, speed: 0, lanes: 0 },
      'pcie-ssd': { on: false, speed: 0, lanes: 0 },
      net: { on: false, speed: 0, lanes: 0 },
      power: { on: false, speed: 0, lanes: 0 },
    };
  }
  const memLanes = cores * 2;
  if (work === 'cpu') {
    return {
      mem: { on: true, speed: 2.6, lanes: memLanes },
      power: { on: true, speed: 2.4, lanes: 4 },
      'pcie-gpu': { on: true, speed: 0.75, lanes: 4 },
      'pcie-ssd': { on: true, speed: 0.55, lanes: 4 },
      net: { on: true, speed: 0.55, lanes: 3 },
    };
  }
  return {
    mem: { on: true, speed: 0.65, lanes: memLanes },
    power: { on: true, speed: 1.0, lanes: 4 },
    'pcie-gpu': { on: true, speed: 0.55, lanes: 4 },
    'pcie-ssd': { on: true, speed: 2.6, lanes: 4 },
    net: { on: true, speed: 2.8, lanes: 3 },
  };
}
