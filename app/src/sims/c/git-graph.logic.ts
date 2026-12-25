export type Commit = { id: string; parents: string[]; lane: number; seq: number; copyOf?: string };
export type Entry = { at: string; what: string };
export type Repo = {
  commits: Record<string, Commit>;
  branches: Record<string, string>;
  lanes: Record<string, number>;
  head: string;
  /** Newest first: HEAD@{0} is where HEAD is now. */
  reflog: Entry[];
  next: number;
  seq: number;
  note: string;
};

export const BRANCH_NAMES = ['feature', 'fix', 'thu'];
export const MAX_COMMITS = 18;

export function create(): Repo {
  return {
    commits: { c0: { id: 'c0', parents: [], lane: 0, seq: 0 } },
    branches: { main: 'c0' },
    lanes: { main: 0 },
    head: 'main',
    reflog: [{ at: 'c0', what: 'commit đầu tiên' }],
    next: 1,
    seq: 1,
    note: 'Repo có một commit. HEAD trỏ vào branch main, còn main trỏ vào commit c0.',
  };
}

export const tip = (r: Repo) => r.branches[r.head];
export const full = (r: Repo) => Object.keys(r.commits).length >= MAX_COMMITS;

export function ancestors(r: Repo, id: string): Set<string> {
  const seen = new Set<string>();
  const todo = [id];
  while (todo.length) {
    const x = todo.pop()!;
    if (seen.has(x)) continue;
    seen.add(x);
    todo.push(...r.commits[x].parents);
  }
  return seen;
}

/** Commits that some branch still leads to. */
export function reachable(r: Repo): Set<string> {
  const all = new Set<string>();
  for (const id of Object.values(r.branches)) for (const x of ancestors(r, id)) all.add(x);
  return all;
}

const moved = (r: Repo, to: string, what: string, note: string, extra: Partial<Repo> = {}): Repo => ({
  ...r,
  ...extra,
  branches: { ...(extra.branches ?? r.branches), [r.head]: to },
  reflog: [{ at: to, what }, ...r.reflog],
  note,
});

export function commit(r: Repo): Repo {
  if (full(r)) return { ...r, note: 'Đồ thị đã đầy. Bấm "Làm lại" để bắt đầu lại.' };
  const id = `c${r.next}`;
  const parent = tip(r);
  const commits = { ...r.commits, [id]: { id, parents: [parent], lane: r.lanes[r.head], seq: r.seq } };
  return moved(r, id, `commit ${id}`, `Tạo ${id} có cha là ${parent}. Chỉ branch ${r.head} tiến lên, các branch khác đứng yên.`, { commits, next: r.next + 1, seq: r.seq + 1 });
}

export function branch(r: Repo): Repo {
  const name = BRANCH_NAMES.find((n) => !(n in r.branches));
  if (!name) return { ...r, note: 'Mô phỏng này chỉ có tối đa bốn branch.' };
  return {
    ...r,
    branches: { ...r.branches, [name]: tip(r) },
    lanes: { ...r.lanes, [name]: Object.keys(r.branches).length },
    note: `Branch ${name} chỉ là một nhãn mới dán vào ${tip(r)}. Không file nào bị sao chép, HEAD vẫn ở ${r.head}.`,
  };
}

export function switchTo(r: Repo, name: string): Repo {
  if (name === r.head || !(name in r.branches)) return { ...r, note: `Bạn đang ở ${r.head} rồi.` };
  const at = r.branches[name];
  return { ...r, head: name, reflog: [{ at, what: `switch ${r.head} → ${name}` }, ...r.reflog], note: `HEAD chuyển sang ${name} (${at}). Commit tiếp theo sẽ đi vào branch này.` };
}

export function merge(r: Repo, other: string): Repo {
  const mine = tip(r);
  const theirs = r.branches[other];
  if (ancestors(r, mine).has(theirs)) return { ...r, note: `Already up to date: ${r.head} đã chứa mọi commit của ${other}.` };
  if (ancestors(r, theirs).has(mine))
    return moved(r, theirs, `merge ${other}: fast-forward`, `Fast-forward: ${r.head} không có commit riêng nên chỉ dời nhãn tới ${theirs}. Không có commit mới.`);
  if (full(r)) return { ...r, note: 'Đồ thị đã đầy. Bấm "Làm lại".' };
  const id = `c${r.next}`;
  const commits = { ...r.commits, [id]: { id, parents: [mine, theirs], lane: r.lanes[r.head], seq: r.seq } };
  return moved(r, id, `merge ${other}`, `Hai bên đều có commit riêng, nên git tạo merge commit ${id} có hai cha: ${mine} và ${theirs}. Commit cũ giữ nguyên.`, { commits, next: r.next + 1, seq: r.seq + 1 });
}

export function rebase(r: Repo, onto: string): Repo {
  const mine = tip(r);
  const target = r.branches[onto];
  const base = ancestors(r, target);
  if (ancestors(r, mine).has(target)) return { ...r, note: `${r.head} đã nằm trên ${onto}, không có gì để rebase.` };
  if (base.has(mine)) return moved(r, target, `rebase ${onto}: fast-forward`, `${r.head} không có commit riêng nên chỉ dời nhãn tới ${target}.`);
  const own = [...ancestors(r, mine)]
    .filter((id) => !base.has(id) && r.commits[id].parents.length === 1)
    .sort((a, b) => r.commits[a].seq - r.commits[b].seq);
  if (Object.keys(r.commits).length + own.length > MAX_COMMITS) return { ...r, note: 'Không đủ chỗ để chép commit. Bấm "Làm lại".' };
  const commits = { ...r.commits };
  let parent = target;
  let seq = r.seq;
  const made: string[] = [];
  const log: Entry[] = [];
  for (const id of own) {
    const copy = `${id}'`;
    let name = copy;
    while (name in commits) name += "'";
    commits[name] = { id: name, parents: [parent], lane: r.lanes[r.head], seq: seq++, copyOf: id };
    log.unshift({ at: name, what: `rebase: chép ${id}` });
    parent = name;
    made.push(name);
  }
  return {
    ...r,
    commits,
    seq,
    branches: { ...r.branches, [r.head]: parent },
    reflog: [...log, ...r.reflog],
    note: `Rebase chép ${own.join(', ')} thành ${made.join(', ')} trên đầu ${onto}. Đây là commit mới (hash khác) vì cha đã đổi. Commit cũ vẫn còn trong reflog.`,
  };
}

/** git reset --hard HEAD~1: follows the first parent. */
export function reset(r: Repo): Repo {
  const from = tip(r);
  const to = r.commits[from].parents[0];
  if (!to) return { ...r, note: 'c0 không có cha nên không lùi được nữa.' };
  const next = moved(r, to, 'reset --hard HEAD~1', '');
  const lost = !reachable(next).has(from);
  return {
    ...next,
    note: lost
      ? `${r.head} lùi về ${to}. Không branch nào dẫn tới ${from} nữa, nhưng nó chưa bị xóa: reflog vẫn ghi ${from} ở HEAD@{1}.`
      : `${r.head} lùi về ${to}. ${from} vẫn còn vì một branch khác dẫn tới nó.`,
  };
}

/** git reset --hard HEAD@{n}. */
export function resetToReflog(r: Repo, n: number): Repo {
  const e = r.reflog[n];
  if (!e) return r;
  if (e.at === tip(r)) return { ...r, note: `HEAD đang ở ${e.at} rồi.` };
  return moved(r, e.at, `reset --hard HEAD@{${n}}`, `Dời ${r.head} tới ${e.at} lấy từ reflog. Cứu được commit đã "mất" miễn là reflog còn ghi nó.`);
}

export type Check = { lo: number; hi: number; mid: number; bad: boolean };

/** Commit 0 is good and commit n is bad. Finds the first bad commit, `firstBad` in 1..n. */
export function bisect(n: number, firstBad: number): Check[] {
  const checks: Check[] = [];
  let lo = 0;
  let hi = n;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    const bad = mid >= firstBad;
    checks.push({ lo, hi, mid, bad });
    if (bad) hi = mid;
    else lo = mid;
  }
  return checks;
}
