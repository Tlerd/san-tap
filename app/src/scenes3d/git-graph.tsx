import React from 'react';
import { Btn, Row, Segmented, Txt } from '../ui';
import { THREE, type Engine, type Paint } from './engine';
import { FILES, BISECT_N, apply, bisectDone, bisectStep, commitOf, hasFix, initBisect, initRepo, place, tagCommit, uncommitted, MAX_CARDS, type Bisect, type Branch, type GitKind, type Op, type Repo } from './logic/git';
import { defineScene } from './types';

type Mode = GitKind | 'bisect';
type S = { mode: Mode; g: Repo; h: Repo; b: Bisect; file: number };

const colX = (i: number) => -5.4 + 1.55 * i;
const laneZ = (l: number) => (l === 0 ? 0 : 2.3 + (l - 1) * 2);
const repoOf = (s: S): Repo => (s.mode === 'hotfix' ? s.h : s.g);

/** Chữ trên một vật, đổi được: mỗi nội dung vẽ một lần rồi ẩn hiện. */
function writer(e: Engine) {
  const made = new Map<string, THREE.Mesh>();
  const current = new Map<string, THREE.Mesh>();
  return (parent: THREE.Object3D, slot: string, text: string, h: number, p: Paint, x: number, y: number, z: number, flat = false) => {
    const key = `${slot}|${text}|${p}`;
    let m = made.get(key);
    if (!m) made.set(key, (m = e.decal(text, h, p, { parent, x, y, z, flat })));
    const old = current.get(slot);
    if (old && old !== m) old.visible = false;
    m.visible = true;
    current.set(slot, m);
  };
}

function skin(obj: THREE.Object3D, mat: THREE.Material | null) {
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || m.userData.ghost) return;
    m.userData.base ??= m.material;
    m.material = mat ?? (m.userData.base as THREE.Material);
  });
}

export const scene = defineScene<S>({
  model: 'git-graph',
  init: (props) => ({
    mode: props.mode === 'hotfix' || props.mode === 'bisect' ? props.mode : 'graph',
    g: initRepo('graph'),
    h: initRepo('hotfix'),
    b: initBisect(),
    file: 1,
  }),
  sim: { step: (s) => ({ ...s, b: bisectStep(s.b) }), ms: 1200, settled: (s) => bisectDone(s.b), shown: (s) => s.mode === 'bisect' },
  viewKey: (s) => {
    const p = [...place(repoOf(s)).values()];
    return `${s.mode}-${Math.max(...p.map((x) => x.col))}-${Math.max(...p.map((x) => x.lane))}`;
  },
  reveal: (s, id) => ((s.mode === 'bisect' || id === 'server') && ['worktree', 'index', 'side', 'tag', 'main'].includes(id) ? { ...s, mode: 'graph' } : id === 'server' ? { ...s, mode: 'hotfix' } : s),
  build(e) {
    e.sheet(16, 12, { y: -0.12, z: 0.8 });
    const must = (name: string) => {
      const o = e.node(name);
      if (!o) throw new Error(`Thiếu node ${name} trong mô hình`);
      return o;
    };
    const cards = Array.from({ length: MAX_CARDS }, (_, i) => ({
      wrap: must(`node:card${i}`),
      cap: must(`node:cap${i}`),
      rows: [0, 1, 2].map((j) => must(`node:row${i}-${j}`)),
    }));
    for (const c of cards) c.wrap.userData.part = 'commit';
    const flagMain = must('node:flag-main');
    const flagSide = must('node:flag-side');
    flagMain.userData.part = 'main';
    flagSide.userData.part = 'side';
    const head = must('part:head');
    const tag = must('part:tag');
    const tags = [tag, tag.clone(true), tag.clone(true), tag.clone(true)];
    tags.slice(1).forEach((t) => tag.parent!.add(t));
    const worktree = must('part:worktree');
    const index = must('part:index');
    const server = must('part:server');
    const wfiles = [0, 1, 2].map((j) => must(`node:wfile${j}`));
    const dirty = [0, 1, 2].map((j) => must(`node:wdirty${j}`));
    const ifiles = [0, 1, 2].map((j) => must(`node:ifile${j}`));
    const sideRail = must('part:side');
    const mainRail = must('part:main');
    const addFlow = e.flows('add').map((p) => e.flow(p, { color: 'court', width: 0.07, on: false }));
    const commitFlow = e.flows('commit').map((p) => e.flow(p, { color: 'ink', width: 0.07, on: false }));
    const write = writer(e);
    wfiles.forEach((n, j) => write(n, `wn${j}`, FILES[j], 0.24, 'ink', 0, 0.24, 0.68, true));
    const arrows = e.group();
    arrows.userData.ghost = true;

    return {
      parts: { worktree, index, commit: cards[0].wrap, main: mainRail, side: sideRail, head, tag, server },
      view: e.narrow ? { az: 0, el: 50 } : { az: 8, el: 40 },
      quiet: e.narrow ? ['commit', 'head', 'tag'] : [],
      minFocus: 3.4,
      labelAt: {
        commit: new THREE.Vector3(colX(0) - 0.2, 0.1, 0.55),
        main: new THREE.Vector3(-6.4, 0.3, 0),
        side: new THREE.Vector3(-6.4, 0.3, 2.3),
      },
      home: (s) => {
        const p = [...place(repoOf(s)).values()];
        const col = s.mode === 'bisect' ? BISECT_N - 1 : Math.max(4, ...p.map((x) => x.col));
        const lane = s.mode === 'bisect' ? 0 : Math.max(1, ...p.map((x) => x.lane));
        const back = s.mode === 'bisect' ? -0.6 : -3.9;
        return new THREE.Box3(new THREE.Vector3(-6.6, 0, back), new THREE.Vector3(s.mode === 'hotfix' ? Math.max(colX(col) + 1.5, 5.8) : Math.max(colX(col) + 1.5, 1.9), 2.7, laneZ(lane) + 0.6));
      },
      update(s, now) {
        const dur = now ? 0 : 650;
        const bis = s.mode === 'bisect';
        const r = repoOf(s);
        for (const o of [worktree, index, sideRail]) o.visible = !bis;
        server.visible = s.mode === 'hotfix';
        for (const c of [...arrows.children]) arrows.remove(c);
        const spots = place(r);
        const list = bis
          ? Array.from({ length: BISECT_N }, (_, i) => ({ id: `${i + 1}`, col: i, lane: 0, orphan: false }))
          : r.commits.map((c) => ({ id: c.id, ...spots.get(c.id)! }));

        cards.forEach((card, i) => {
          const it = list[i];
          if (!it) {
            card.wrap.visible = false;
            return;
          }
          const at = { x: colX(it.col), y: 0, z: laneZ(it.lane), s: it.orphan ? 0.82 : 1 };
          if (card.wrap.visible && dur) e.to(card.wrap, at, dur);
          else {
            e.kill(card.wrap, 'pose');
            card.wrap.position.set(at.x, at.y, at.z);
            card.wrap.scale.setScalar(at.s);
          }
          card.wrap.visible = true;
          skin(card.wrap, it.orphan ? e.mat('base3') : null);
          if (bis) {
            const mark = s.b.marks[i];
            skin(card.cap, mark ? e.mat(mark === 'good' ? 'court' : 'red') : null);
            write(card.cap, `cap${i}`, `commit ${it.id}`, 0.22, mark ? 'white' : 'ink', 0, 0.15, 0.022);
            card.rows.forEach((row, j) => {
              skin(row, null);
              const text = j === 0 ? (mark === 'good' ? 'good' : mark === 'bad' ? 'bad' : 'chưa thử') : j === 1 && s.b.at === i ? 'đang thử' : ' ';
              write(row, `r${i}-${j}`, text, 0.2, mark === 'bad' ? 'red' : mark === 'good' ? 'court' : 'inkSoft', 0, 0.115, 0.04);
              if (!mark && j === 0) write(row, `r${i}-${j}`, text, 0.2, 'ink', 0, 0.115, 0.04);
            });
            return;
          }
          const c = commitOf(r, it.id);
          const parent = c.parents[0] ? commitOf(r, c.parents[0]) : null;
          skin(card.cap, null);
          if (it.orphan) skin(card.cap, e.mat('base3'));
          write(card.cap, `cap${i}`, it.orphan ? `${c.id} mồ côi` : c.fix ? `${c.id} sửa lỗi` : `commit ${c.id}`, 0.22, 'ink', 0, 0.15, 0.022);
          card.rows.forEach((row, j) => {
            const changed = !parent || parent.files[j] !== c.files[j];
            if (!it.orphan) skin(row, changed ? e.mat('mark') : null);
            write(row, `r${i}-${j}`, `${FILES[j]} v${versionOf(r, j, c.files[j])}`, 0.19, 'chip', 0, 0.115, 0.04);
          });
        });

        const headId = bis ? null : r.head === 'main' ? r.main : r.side!;
        const headSpot = bis ? { col: s.b.at ?? BISECT_N - 1, lane: 0 } : spots.get(headId!)!;
        e.to(head, { x: colX(headSpot.col) - 0.36, z: laneZ(headSpot.lane) - 0.3 }, dur);

        flagMain.visible = !bis;
        flagSide.visible = !bis && !!r.side;
        if (!bis) {
          const m = spots.get(r.main)!;
          e.to(flagMain, { x: colX(m.col), z: laneZ(m.lane), y: 0 }, dur);
          write(flagMain, 'fm', 'main', 0.3, 'white', 0.62, 2.31, -0.26);
          if (r.side) {
            const sp = spots.get(r.side)!;
            e.to(flagSide, { x: colX(sp.col), z: laneZ(sp.lane), y: r.side === r.main ? 0.5 : 0 }, dur);
            write(flagSide, 'fs', s.mode === 'hotfix' ? 'hotfix' : 'feature', 0.28, 'chip', 0.62, 2.31, -0.26);
          }
          for (const c of r.commits) {
            const a = spots.get(c.id)!;
            for (const pid of c.parents) {
              const b = spots.get(pid)!;
              const from = new THREE.Vector3(colX(a.col) - 0.62, 0.3, laneZ(a.lane) + (a.lane === b.lane ? 0.2 : 0));
              const to = new THREE.Vector3(colX(b.col) + 0.62, 0.3, laneZ(b.lane) + (a.lane === b.lane ? 0.2 : 0));
              e.arrow(from, to, a.orphan ? 'base3' : a.lane === 0 ? 'ink' : 'mark', 0.07, arrows);
            }
          }
        }

        tags.forEach((t, i) => {
          const item = bis ? undefined : r.tags.slice(-tags.length)[i];
          t.visible = !!item;
          if (!item) return;
          const sp = spots.get(item.at)!;
          t.position.set(colX(sp.col), 0, laneZ(sp.lane) + 0.05);
          write(t, `tag${i}`, item.name, 0.26, 'chip', 0.08, 0.2, 0.47);
        });

        const hc = bis ? null : commitOf(r, headId!);
        dirty.forEach((d, j) => {
          d.visible = !!hc && r.work[j] !== r.index[j];
        });
        ifiles.forEach((f, j) => {
          f.visible = !!hc && r.index[j] !== hc.files[j];
        });
        wfiles.forEach((f, j) => skin(f, r.conflict?.includes(j) ? e.mat('red') : null));
        const staged = !!hc && r.index.some((v, j) => v !== hc.files[j]);
        const changed = !bis && r.work.some((v, j) => v !== r.index[j]);
        addFlow.forEach((f) => f.setOn(changed));
        commitFlow.forEach((f) => f.setOn(!bis && staged));
        if (!bis) write(server, 'srv', `chạy ${r.live}`, 0.34, hasFix(r, tagCommit(r, r.live)) ? 'mint' : 'white', 0, 1.215, 0.15, true);
        e.flag('side', s.mode === 'hotfix' ? 'Nhánh hotfix' : 'Nhánh feature');
        e.flag('server', s.mode === 'hotfix' && !hasFix(r, tagCommit(r, r.live)) ? 'Server còn lỗi' : 'Server', s.mode === 'hotfix' && !hasFix(r, tagCommit(r, r.live)) ? 'red' : null);
        e.invalidate();
      },
    };
  },
  status: (s) => {
    if (s.mode === 'bisect') {
      const b = s.b;
      const mark = b.at === null ? '' : b.marks[b.at];
      return {
        text: bisectDone(b)
          ? `Tìm ra: commit ${b.hi + 1} là commit đầu tiên bị lỗi, sau ${b.tests} lần thử.`
          : b.at === null
            ? `Commit 1 chạy đúng, commit ${BISECT_N} chạy sai. Bấm Một nhịp để thử commit ở giữa.`
            : `Thử commit ${b.at + 1}: ${mark}. Còn lại khoảng giữa commit ${b.lo + 1} và ${b.hi + 1}.`,
        tone: bisectDone(b) ? 'court' : 'mark',
        counters: [
          { label: 'Số lần thử', value: `${b.tests}` },
          { label: 'Nếu dò từng commit, tối đa', value: `${BISECT_N - 2}` },
        ],
      };
    }
    const r = repoOf(s);
    const counters = [{ label: 'File sửa chưa commit', value: `${uncommitted(r)}` }];
    if (s.mode === 'hotfix') counters.push({ label: 'Server đang chạy', value: r.live });
    else counters.push({ label: 'HEAD đang ở', value: r.head === 'main' ? 'main' : 'feature' });
    return { text: r.note, tone: r.tone, counters };
  },
  Actions: ({ s, set }) => {
    const mode = s.mode;
    const run = (op: Op) =>
      set((v) => (v.mode === 'hotfix' ? { ...v, h: apply(v.h, op, 'hotfix') } : { ...v, g: apply(v.g, op, 'graph') }));
    const r = repoOf(s);
    const B = (label: string, type: Exclude<Op['type'], 'edit' | 'switch'>, primary = false) => <Btn small kind={primary ? 'primary' : undefined} label={label} onPress={() => run({ type })} />;
    return (
      <>
        <Segmented<Mode> label="Tình huống" value={mode} onChange={(m) => set((v) => ({ ...v, mode: m }))} options={[{ value: 'graph', label: 'Merge, rebase' }, { value: 'hotfix', label: 'Hotfix' }, { value: 'bisect', label: 'Bisect' }]} />
        {mode === 'bisect' ? (
          <>
            <Txt v="small" tone="muted">Dùng Chạy hoặc Một nhịp ở dưới. Mỗi nhịp là một lần checkout và thử.</Txt>
            <Row>
              <Btn small label="Đổi commit gây lỗi" onPress={() => set((v) => ({ ...v, b: initBisect((v.b.culprit % (BISECT_N - 1)) + 1) }))} />
            </Row>
          </>
        ) : (
          <>
            <Segmented label="File đem sửa" value={String(s.file)} onChange={(f) => set((v) => ({ ...v, file: Number(f) }))} options={FILES.map((f, i) => ({ value: String(i), label: f }))} />
            <Row>
              <Btn small label="Sửa file" onPress={() => run({ type: 'edit', file: s.file })} />
              {B('git add', 'add')}
              {B('git commit', 'commit', true)}
            </Row>
            {mode === 'graph' ? (
              <>
                <Segmented<Branch> label="git switch" value={r.head} onChange={(to) => run({ type: 'switch', to })} options={[{ value: 'main', label: 'main' }, { value: 'side', label: 'feature' }]} />
                <Row>
                  {B('Merge feature vào main', 'merge')}
                  {B('Rebase feature lên main', 'rebase')}
                </Row>
              </>
            ) : (
              <>
                <Row>
                  {B('Tách hotfix từ v1.4.0', 'branch')}
                  {B('Sửa lỗi, gắn tag', 'fix', true)}
                </Row>
                <Row>
                  {B('Phát hành tag mới nhất', 'deploy')}
                  {B('Rollback', 'rollback')}
                </Row>
                <Row>
                  {B('Gộp hotfix vào main', 'merge')}
                  {B('Gắn tag cho main', 'tag')}
                </Row>
              </>
            )}
            {r.conflict ? (
              <Row>
                {B('Gỡ conflict, giữ cả hai', 'resolve', true)}
                {B('merge --abort', 'abort')}
              </Row>
            ) : null}
            <Row>
              {B('git revert', 'revert')}
              {B('reset --hard HEAD~1', 'reset')}
              {B('Cứu bằng reflog', 'rescue')}
            </Row>
          </>
        )}
        <Row>
          <Btn small kind="quiet" label="Làm lại từ đầu" onPress={() => set((v) => ({ ...v, g: initRepo('graph'), h: initRepo('hotfix'), b: initBisect(v.b.culprit) }))} />
        </Row>
      </>
    );
  },
});

/** Số phiên bản dễ đọc của một file: thứ tự nội dung đó xuất hiện. */
function versionOf(r: Repo, file: number, v: number): number {
  const all = [...new Set(r.commits.map((c) => c.files[file]))].sort((a, b) => a - b);
  return all.indexOf(v) + 1;
}
