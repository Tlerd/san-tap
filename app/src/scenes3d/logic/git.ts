/** Kho git thu nhỏ: ba file, hai nhánh. Đủ để thấy commit là ảnh chụp, merge, rebase, revert, reset, reflog và bisect. */
export const FILES = ['đặt sân', 'giá', 'giờ'] as const;
export const MAX_COL = 7;
export const MAX_CARDS = 16;
export type Branch = 'main' | 'side';
export type Files = [number, number, number];
export type Commit = { id: string; parents: string[]; lane: 0 | 1; col: number; files: Files; fix?: boolean };
export type Tag = { name: string; at: string };
export type Repo = {
  commits: Commit[];
  main: string;
  side: string | null;
  head: Branch;
  work: Files;
  index: Files;
  seq: number;
  letter: number;
  tags: Tag[];
  live: string;
  conflict: number[] | null;
  reflog: { ref: Branch; id: string }[];
  note: string;
  tone: 'court' | 'mark' | 'red';
};
export type GitKind = 'graph' | 'hotfix';
export type Op =
  | { type: 'edit'; file: number }
  | { type: 'add' | 'commit' | 'branch' | 'merge' | 'resolve' | 'abort' | 'rebase' | 'revert' | 'reset' | 'rescue' | 'tag' | 'deploy' | 'rollback' | 'fix' }
  | { type: 'switch'; to: Branch };

const c = (id: string, parents: string[], lane: 0 | 1, col: number, files: Files): Commit => ({ id, parents, lane, col, files });

export function initRepo(kind: GitKind): Repo {
  const a = c('A', [], 0, 0, [1, 1, 1]);
  const b = c('B', ['A'], 0, 1, [2, 1, 1]);
  const base: Omit<Repo, 'commits' | 'main' | 'side' | 'work' | 'index' | 'letter' | 'note'> = {
    head: 'main', seq: 9, tags: [{ name: 'v1.4.0', at: 'B' }], live: 'v1.4.0', conflict: null, reflog: [], tone: 'mark',
  };
  if (kind === 'hotfix') {
    const d = c('C', ['B'], 0, 2, [2, 2, 1]);
    const e = c('D', ['C'], 0, 3, [3, 2, 1]);
    return { ...base, commits: [a, b, d, e], main: 'D', side: null, work: [...e.files], index: [...e.files], letter: 4, note: 'Bản v1.4.0 đang chạy có lỗi tổng tiền âm. main đã đi thêm hai commit còn dở. Hãy tách hotfix từ tag v1.4.0.', tone: 'red' };
  }
  const main = c('C', ['B'], 0, 2, [2, 1, 2]);
  const e = c('E', ['B'], 1, 2, [2, 2, 1]);
  const f = c('F', ['E'], 1, 3, [3, 2, 1]);
  return { ...base, commits: [a, b, main, e, f], main: 'C', side: 'F', work: [...main.files], index: [...main.files], letter: 6, note: 'main và feature tách nhau ở commit B. Mỗi thẻ là ảnh chụp cả ba file, ô vàng là file đã đổi.' };
}

export const commitOf = (r: Repo, id: string): Commit => r.commits.find((x) => x.id === id)!;
export const tipOf = (r: Repo, b: Branch): Commit | null => {
  const id = b === 'main' ? r.main : r.side;
  return id ? commitOf(r, id) : null;
};
export const headCommit = (r: Repo): Commit => tipOf(r, r.head)!;

export function ancestors(r: Repo, id: string): Set<string> {
  const seen = new Set<string>();
  const todo = [id];
  while (todo.length) {
    const x = todo.pop()!;
    if (seen.has(x)) continue;
    seen.add(x);
    todo.push(...commitOf(r, x).parents);
  }
  return seen;
}

/** Commit còn đi tới được từ một branch hay tag. Còn lại là mồ côi. */
export function reachable(r: Repo): Set<string> {
  const out = new Set<string>();
  for (const id of [r.main, r.side, ...r.tags.map((t) => t.at)]) if (id) for (const x of ancestors(r, id)) out.add(x);
  return out;
}

export function mergeBase(r: Repo, x: string, y: string): string {
  const ax = ancestors(r, x);
  const common = [...ancestors(r, y)].filter((id) => ax.has(id)).map((id) => commitOf(r, id));
  return common.sort((p, q) => q.col - p.col)[0].id;
}

/** Chỗ đứng trên lưới: commit mồ côi bị đẩy xuống các làn phía dưới. */
export function place(r: Repo): Map<string, { col: number; lane: number; orphan: boolean }> {
  const live = reachable(r);
  const used = new Set<string>();
  const out = new Map<string, { col: number; lane: number; orphan: boolean }>();
  const ordered = [...r.commits].sort((p, q) => Number(live.has(q.id)) - Number(live.has(p.id)));
  for (const x of ordered) {
    const orphan = !live.has(x.id);
    let lane: number = orphan ? 2 : x.lane;
    while (used.has(`${x.col},${lane}`)) lane++;
    used.add(`${x.col},${lane}`);
    out.set(x.id, { col: x.col, lane, orphan });
  }
  return out;
}

export const hasFix = (r: Repo, id: string): boolean => [...ancestors(r, id)].some((x) => commitOf(r, x).fix);
export const tagCommit = (r: Repo, name: string): string => r.tags.find((t) => t.name === name)!.at;
export const uncommitted = (r: Repo): number => {
  const h = headCommit(r).files;
  return h.filter((v, i) => r.work[i] !== v || r.index[i] !== v).length;
};

const say = (r: Repo, note: string, tone: Repo['tone'] = 'court'): Repo => ({ ...r, note, tone });
const full = (r: Repo, col: number) => col > MAX_COL || r.commits.length >= MAX_CARDS;
const FULL = 'Hết chỗ trên bàn. Bấm "Làm lại từ đầu".';

const setRef = (r: Repo, b: Branch, id: string): Repo => (b === 'main' ? { ...r, main: id } : { ...r, side: id });
const onBranch = (r: Repo, b: Branch): Repo => ({ ...r, head: b, work: [...tipOf(r, b)!.files], index: [...tipOf(r, b)!.files] });
const sideName = (kind: GitKind) => (kind === 'hotfix' ? 'hotfix' : 'feature');

function newCommit(r: Repo, files: Files, parents: string[], lane: 0 | 1, id?: string, fix?: boolean): Repo | null {
  const col = Math.max(...parents.map((p) => commitOf(r, p).col)) + 1;
  if (full(r, col)) return null;
  const name = id ?? String.fromCharCode(65 + r.letter);
  return { ...r, letter: id ? r.letter : r.letter + 1, commits: [...r.commits, { id: name, parents, lane, col, files, fix }] };
}

/** Gộp ba bản theo từng file. Trả về file kết quả và danh sách file hai bên cùng đổi. */
export function threeWay(base: Files, ours: Files, theirs: Files): { files: Files; conflicts: number[] } {
  const conflicts: number[] = [];
  const files = base.map((o, i) => {
    if (ours[i] === o) return theirs[i];
    if (theirs[i] === o || theirs[i] === ours[i]) return ours[i];
    conflicts.push(i);
    return ours[i];
  }) as Files;
  return { files, conflicts };
}

const names = (xs: number[]) => xs.map((i) => FILES[i]).join(', ');

export function apply(r: Repo, op: Op, kind: GitKind = 'graph'): Repo {
  const side = sideName(kind);
  const here = r.head === 'main' ? 'main' : side;
  if (r.conflict && op.type !== 'resolve' && op.type !== 'abort') return say(r, 'Đang giữa một lần merge có conflict. Gỡ conflict hoặc --abort trước.', 'red');
  switch (op.type) {
    case 'edit': {
      const work = [...r.work] as Files;
      work[op.file] = r.seq + 1;
      return say({ ...r, work, seq: r.seq + 1 }, `Bạn sửa file ${FILES[op.file]} trong working tree. Git chưa lưu gì cả.`, 'mark');
    }
    case 'add': {
      const n = r.work.filter((v, i) => v !== r.index[i]).length;
      if (!n) return say(r, 'Không có gì mới để git add. Sửa một file trước.', 'mark');
      return say({ ...r, index: [...r.work] }, `git add chép ${n} file vào index, bản nháp của commit kế tiếp.`);
    }
    case 'commit': {
      const h = headCommit(r);
      if (r.index.every((v, i) => v === h.files[i])) return say(r, 'Index chưa có gì khác commit hiện tại. git add trước.', 'mark');
      const next = newCommit(r, [...r.index], [h.id], r.head === 'main' ? 0 : 1);
      if (!next) return say(r, FULL, 'red');
      const id = next.commits[next.commits.length - 1].id;
      return say(setRef(next, r.head, id), `Commit ${id} chụp cả ba file, cha là ${h.id}. Chỉ branch ${here} dời tới.`);
    }
    case 'branch':
      if (r.side) return say(r, `Branch ${side} đã có rồi. Dùng git switch.`, 'mark');
      {
        const at = kind === 'hotfix' ? tagCommit(r, 'v1.4.0') : headCommit(r).id;
        return say(onBranch({ ...r, side: at }, 'side'), `git switch -c ${side}: thêm một cái tên trỏ vào ${at}. Không file nào bị chép.`);
      }
    case 'switch': {
      if (!tipOf(r, op.to)) return say(r, `Chưa có branch ${side}.`, 'mark');
      const from = headCommit(r).files;
      const to = tipOf(r, op.to)!.files;
      const dirty = [0, 1, 2].filter((i) => r.work[i] !== from[i] || r.index[i] !== from[i]);
      if (dirty.some((i) => from[i] !== to[i])) return say(r, `git từ chối switch: file ${names(dirty)} đang sửa dở sẽ bị đè. Commit hoặc stash trước.`, 'red');
      const work = [...to] as Files;
      const index = [...to] as Files;
      for (const i of dirty) {
        work[i] = r.work[i];
        index[i] = r.index[i];
      }
      return say({ ...r, head: op.to, work, index }, `HEAD chuyển sang ${op.to === 'main' ? 'main' : side}. File trên đĩa đổi theo ảnh chụp ở đó.`);
    }
    case 'merge': {
      if (!r.side) return say(r, `Chưa có branch ${side} để gộp.`, 'mark');
      if (uncommitted(r)) return say(r, 'Còn việc dở. Commit trước khi merge.', 'mark');
      const m = commitOf(r, r.main);
      const s = commitOf(r, r.side);
      if (ancestors(r, m.id).has(s.id)) return say(r, `main đã chứa hết ${side}. Không có gì để gộp.`, 'mark');
      if (ancestors(r, s.id).has(m.id)) return say(onBranch({ ...r, main: s.id }, 'main'), `Fast-forward: main chỉ dời tên tới ${s.id}, không tạo commit mới.`);
      const base = commitOf(r, mergeBase(r, m.id, s.id));
      const res = threeWay(base.files, m.files, s.files);
      const next = onBranch(r, 'main');
      if (res.conflicts.length) {
        const work = [...res.files] as Files;
        for (const i of res.conflicts) work[i] = -1;
        return say({ ...next, conflict: res.conflicts, work }, `Conflict ở file ${names(res.conflicts)}: từ merge base ${base.id}, cả hai bên đều đổi. Git dừng để bạn chọn.`, 'red');
      }
      return mergeCommit(next, res.files, `So ba bản (merge base ${base.id}): không file nào bị hai bên cùng đổi.`);
    }
    case 'resolve': {
      if (!r.conflict) return say(r, 'Không có conflict nào.', 'mark');
      const m = commitOf(r, r.main);
      const s = commitOf(r, r.side!);
      const res = threeWay(commitOf(r, mergeBase(r, m.id, s.id)).files, m.files, s.files);
      let seq = r.seq;
      const files = [...res.files] as Files;
      for (const i of res.conflicts) files[i] = ++seq;
      return mergeCommit({ ...r, seq, conflict: null }, files, 'Bạn sửa file giữ cả hai ý, add rồi merge --continue. Nhớ chạy test.');
    }
    case 'abort':
      return say(onBranch({ ...r, conflict: null }, 'main'), 'git merge --abort: quay lại như trước khi gộp.', 'mark');
    case 'rebase': {
      if (!r.side) return say(r, `Chưa có branch ${side} để rebase.`, 'mark');
      if (uncommitted(r)) return say(r, 'Còn việc dở. Commit trước khi rebase.', 'mark');
      const onMain = ancestors(r, r.main);
      const own = [...ancestors(r, r.side)].filter((id) => !onMain.has(id)).map((id) => commitOf(r, id)).filter((x) => x.parents.length === 1).sort((p, q) => p.col - q.col);
      if (!own.length || ancestors(r, r.side).has(r.main)) return say(r, `${side} đã nằm trên đầu main rồi. Không có gì để chép.`, 'mark');
      let next: Repo = r;
      let parent = r.main;
      const clashes: number[] = [];
      for (const old of own) {
        const res = threeWay(commitOf(r, old.parents[0]).files, commitOf(next, parent).files, old.files);
        for (const i of res.conflicts) {
          res.files[i] = next.seq + 1;
          next = { ...next, seq: next.seq + 1 };
          if (!clashes.includes(i)) clashes.push(i);
        }
        let id = `${old.id}'`;
        while (next.commits.some((x) => x.id === id)) id += "'";
        const made = newCommit(next, res.files, [parent], 1, id, old.fix);
        if (!made) return say(r, FULL, 'red');
        next = made;
        parent = id;
      }
      const done = onBranch({ ...next, side: parent, reflog: [...r.reflog, { ref: 'side', id: r.side }] }, 'side');
      const extra = clashes.length ? ` Có conflict ở ${names(clashes)}, bạn sửa rồi rebase --continue.` : '';
      return say(done, `Rebase chép ${own.length} commit lên đầu main với hash mới. Bản cũ thành mồ côi.${extra}`, clashes.length ? 'mark' : 'court');
    }
    case 'revert': {
      const h = headCommit(r);
      if (!h.parents.length) return say(r, 'Commit đầu tiên, không có gì để đảo ngược.', 'mark');
      if (uncommitted(r)) return say(r, 'git revert cần cây làm việc sạch. Commit hoặc stash trước.', 'mark');
      const files = [...commitOf(r, h.parents[0]).files] as Files;
      const next = newCommit(r, files, [h.id], r.head === 'main' ? 0 : 1);
      if (!next) return say(r, FULL, 'red');
      const id = next.commits[next.commits.length - 1].id;
      const merge = h.parents.length > 1 ? ' Đây là merge commit nên cần -m 1.' : '';
      return say(onBranch(setRef(next, r.head, id), r.head), `git revert tạo commit ${id} làm ngược ${h.id}. Lịch sử còn nguyên, đẩy lên được bình thường.${merge}`);
    }
    case 'reset': {
      const h = headCommit(r);
      if (!h.parents.length) return say(r, 'Không còn commit nào phía sau.', 'mark');
      const lost = uncommitted(r);
      const next = onBranch(setRef({ ...r, reflog: [...r.reflog, { ref: r.head, id: h.id }] }, r.head, h.parents[0]), r.head);
      return say(next, lost ? `reset --hard: ${here} lùi về ${h.parents[0]}, và ${lost} file đang sửa bị đè. Git chưa từng lưu chúng nên mất hẳn.` : `reset --hard: ${here} lùi về ${h.parents[0]}. ${h.id} mất khỏi log nhưng reflog còn nhớ.`, lost ? 'red' : 'mark');
    }
    case 'rescue': {
      const last = r.reflog[r.reflog.length - 1];
      if (!last) return say(r, 'Reflog chưa có chỗ cũ nào. Thử reset hay rebase trước.', 'mark');
      if (uncommitted(r)) return say(r, 'Còn việc dở, reset sẽ đè mất. Commit trước đã.', 'mark');
      const next = onBranch(setRef({ ...r, reflog: r.reflog.slice(0, -1) }, last.ref, last.id), last.ref);
      return say(next, `Reflog nhớ chỗ đứng cũ là ${last.id}. Đưa ${last.ref === 'main' ? 'main' : side} về đó, commit sống lại.`);
    }
    case 'tag': {
      const at = r.main;
      if (r.tags.some((t) => t.at === at)) return say(r, `Commit ${at} đã có tag. Tag đã đẩy thì đừng dời.`, 'mark');
      const name = `v1.4.${r.tags.length}`;
      return say({ ...r, tags: [...r.tags, { name, at }] }, `Tag ${name} dán cố định vào ${at}.`);
    }
    case 'fix': {
      if (!r.side) return say(r, 'Tách branch hotfix từ v1.4.0 trước.', 'mark');
      const on = r.head === 'side' ? r : onBranch(r, 'side');
      const files = [...headCommit(on).files] as Files;
      files[1] = on.seq + 1;
      const next = newCommit({ ...on, seq: on.seq + 1 }, files, [on.side!], 1, undefined, true);
      if (!next) return say(r, FULL, 'red');
      const id = next.commits[next.commits.length - 1].id;
      const tagged = { ...next, side: id, tags: [...next.tags, { name: `v1.4.${next.tags.length}`, at: id }] };
      return say(onBranch(tagged, 'side'), `Commit ${id} sửa giá, có test, và được gắn tag ${tagged.tags[tagged.tags.length - 1].name}. main chưa có bản sửa này.`);
    }
    case 'deploy': {
      const tag = r.tags[r.tags.length - 1];
      const before = hasFix(r, tagCommit(r, r.live));
      if (tag.name === r.live) return say(r, `${tag.name} đang chạy rồi. Gắn tag mới rồi phát hành.`, 'mark');
      const after = hasFix(r, tag.at);
      return say({ ...r, live: tag.name }, after ? `Server chạy ${tag.name}, có bản sửa.` : before ? `Server chạy ${tag.name}, thiếu bản sửa: lỗi cũ quay lại. Đó là regression do quy trình.` : `Server chạy ${tag.name}. Bản này chưa có bản sửa.`, after ? 'court' : 'red');
    }
    case 'rollback': {
      const i = r.tags.findIndex((t) => t.name === r.live);
      if (i <= 0) return say(r, 'Không còn bản nào cũ hơn để rollback.', 'mark');
      const live = r.tags[i - 1].name;
      return say({ ...r, live }, `Rollback: server chạy lại ${live}. Code trong repo không đổi gì.`, 'mark');
    }
  }
}

function mergeCommit(r: Repo, files: Files, note: string): Repo {
  const next = newCommit(r, files, [r.main, r.side!], 0, 'M' + (r.commits.filter((x) => x.parents.length > 1).length || ''));
  if (!next) return say(r, FULL, 'red');
  const id = next.commits[next.commits.length - 1].id;
  return say(onBranch({ ...next, main: id }, 'main'), `${note} ${id} là merge commit có hai cha.`);
}

// ---------- git bisect ----------
export const BISECT_N = 8;
export type Mark = 'good' | 'bad';
export type Bisect = { culprit: number; lo: number; hi: number; at: number | null; marks: Record<number, Mark>; tests: number };

export const initBisect = (culprit = 5): Bisect => ({ culprit, lo: 0, hi: BISECT_N - 1, at: null, marks: { 0: 'good', [BISECT_N - 1]: 'bad' }, tests: 0 });
export const bisectDone = (b: Bisect): boolean => b.hi - b.lo <= 1;
export function bisectStep(b: Bisect): Bisect {
  if (bisectDone(b)) return b;
  const mid = Math.floor((b.lo + b.hi) / 2);
  const bad = mid >= b.culprit;
  return { ...b, at: mid, tests: b.tests + 1, lo: bad ? b.lo : mid, hi: bad ? mid : b.hi, marks: { ...b.marks, [mid]: bad ? 'bad' : 'good' } };
}
