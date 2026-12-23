/**
 * Raft rút gọn, chạy theo nhịp. Tin nhắn tới nơi ngay trong nhịp, nên mỗi nhịp là một vòng gửi và nhận.
 * Giữ đúng các luật quan trọng: mỗi term một phiếu, phiếu chỉ cho log không cũ hơn mình,
 * quá bán trên tổng số node, leader chỉ commit mục của term hiện tại, thấy term cao hơn thì lùi.
 */
export type Role = 'follower' | 'candidate' | 'leader';
export type Entry = { term: number; cmd: string };
export type RaftNode = {
  id: number;
  alive: boolean;
  role: Role;
  term: number;
  votedFor: number | null;
  votes: number[];
  log: Entry[];
  commit: number;
  timer: number;
};
export type Msg = { from: number; to: number; kind: 'heartbeat' | 'vote-request' | 'vote' };
export type RaftState = { t: number; nodes: RaftNode[]; group: number[]; msgs: Msg[]; note: string; seq: number; quietFor: number };

export const N = 5;
export const MAJORITY = Math.floor(N / 2) + 1;

/** Thời gian chờ bầu cử khác nhau giữa các node, để ít khi hai node cùng ứng cử. */
export const electionTimeout = (id: number, term: number): number => 3 + ((id * 2 + term * 3) % 5);

export function initRaft(): RaftState {
  const nodes: RaftNode[] = Array.from({ length: N }, (_, id) => ({
    id,
    alive: true,
    role: id === 0 ? 'leader' : 'follower',
    term: 1,
    votedFor: 0,
    votes: id === 0 ? [0, 1, 2] : [],
    log: [{ term: 1, cmd: 'x1' }],
    commit: 1,
    timer: electionTimeout(id, 1),
  }));
  return { t: 0, nodes, group: [0, 0, 0, 0, 0], msgs: [], note: 'S1 là leader của term 1. Nó gửi heartbeat đều đặn để các node khác biết nó còn sống.', seq: 2, quietFor: 0 };
}

export const canReach = (s: RaftState, a: number, b: number): boolean => a !== b && s.nodes[a].alive && s.nodes[b].alive && s.group[a] === s.group[b];
const lastTerm = (n: RaftNode) => (n.log.length ? n.log[n.log.length - 1].term : 0);
const upToDate = (cand: RaftNode, voter: RaftNode) => lastTerm(cand) > lastTerm(voter) || (lastTerm(cand) === lastTerm(voter) && cand.log.length >= voter.log.length);
const name = (id: number) => `S${id + 1}`;

const clone = (s: RaftState): RaftState => ({ ...s, group: [...s.group], msgs: [], nodes: s.nodes.map((n) => ({ ...n, votes: [...n.votes], log: [...n.log] })) });

function follow(n: RaftNode, term: number) {
  if (term > n.term) {
    n.term = term;
    n.votedFor = null;
  }
  n.role = 'follower';
  n.votes = [];
}

export function step(prev: RaftState): RaftState {
  const s = clone(prev);
  s.t++;
  s.quietFor++;
  const notes: string[] = [];

  // Ứng viên gom đủ phiếu ở nhịp trước thì nhậm chức.
  for (const n of s.nodes)
    if (n.alive && n.role === 'candidate' && n.votes.length >= MAJORITY) {
      n.role = 'leader';
      notes.push(`${name(n.id)} có ${n.votes.length}/5 phiếu, quá bán, nên thành leader của term ${n.term}.`);
    }

  // Leader gửi heartbeat kèm log.
  const beaten = new Set<number>();
  for (const l of s.nodes) {
    if (!l.alive || l.role !== 'leader') continue;
    const acks = [l.id];
    for (const p of s.nodes) {
      if (!canReach(s, l.id, p.id)) continue;
      s.msgs.push({ from: l.id, to: p.id, kind: 'heartbeat' });
      if (p.term > l.term) {
        const old = l.term;
        follow(l, p.term);
        l.timer = electionTimeout(l.id, l.term);
        notes.push(`${name(l.id)} (term ${old}) thấy term ${p.term} cao hơn, nên tự lùi về follower.`);
        break;
      }
      follow(p, l.term);
      p.log = [...l.log];
      p.timer = electionTimeout(p.id, p.term);
      beaten.add(p.id);
      acks.push(p.id);
    }
    if ((l.role as Role) !== 'leader') continue;
    if (acks.length >= MAJORITY && l.log.length > l.commit && lastTerm(l) === l.term) {
      l.commit = l.log.length;
      notes.push(`${name(l.id)} chép được sang ${acks.length}/5 node (tính cả nó), quá bán, nên commit.`);
    } else if (l.log.length > l.commit && acks.length < MAJORITY) notes.push(`${name(l.id)} chỉ tới được ${acks.length}/5 node. Chưa quá bán, nên không được commit.`);
    for (const id of acks) s.nodes[id].commit = Math.max(s.nodes[id].commit, Math.min(l.commit, s.nodes[id].log.length));
  }

  // Follower và ứng viên hết giờ chờ thì mở cuộc bầu mới.
  for (const n of s.nodes) {
    if (!n.alive || n.role === 'leader' || beaten.has(n.id)) continue;
    if (--n.timer > 0) continue;
    n.term++;
    n.role = 'candidate';
    n.votedFor = n.id;
    n.votes = [n.id];
    n.timer = electionTimeout(n.id, n.term);
    for (const v of s.nodes) {
      if (!canReach(s, n.id, v.id)) continue;
      s.msgs.push({ from: n.id, to: v.id, kind: 'vote-request' });
      if (v.term > n.term) {
        follow(n, v.term);
        break;
      }
      if (v.term < n.term) follow(v, n.term);
      if ((v.votedFor === null || v.votedFor === n.id) && upToDate(n, v)) {
        v.votedFor = n.id;
        v.timer = electionTimeout(v.id, v.term);
        n.votes.push(v.id);
        s.msgs.push({ from: v.id, to: n.id, kind: 'vote' });
      }
    }
    if ((n.role as Role) === 'candidate')
      notes.push(
        n.votes.length >= MAJORITY
          ? `${name(n.id)} không nghe heartbeat, nên ứng cử ở term ${n.term} và nhận ${n.votes.length}/5 phiếu.`
          : `${name(n.id)} ứng cử ở term ${n.term} nhưng chỉ có ${n.votes.length}/5 phiếu. Cần ít nhất ${MAJORITY}, nên phía này không có leader.`,
      );
  }

  if (notes.length) {
    s.note = notes.join(' ');
  } else {
    const ls = leaders(s);
    if (ls.length === 1) s.note = `${name(ls[0].id)} (term ${ls[0].term}) gửi heartbeat. Các node nhận được đặt lại đồng hồ chờ.`;
    else if (ls.length === 2) s.note = `Có hai node tự coi là leader, nhưng khác term. Chỉ phía có ${MAJORITY} node trở lên mới commit được.`;
    else s.note = 'Chưa có leader. Các node đang đếm ngược tới lúc ứng cử.';
  }
  return s;
}

export const leaders = (s: RaftState): RaftNode[] => s.nodes.filter((n) => n.alive && n.role === 'leader');
export const mainLeader = (s: RaftState): RaftNode | null => leaders(s).sort((a, b) => b.term - a.term)[0] ?? null;

export function propose(prev: RaftState, leaderId: number): RaftState {
  const s = clone(prev);
  const l = s.nodes[leaderId];
  if (!l.alive || l.role !== 'leader') return { ...s, note: `${name(leaderId)} không phải leader, nên từ chối ghi.` };
  const cmd = `x${s.seq}`;
  l.log.push({ term: l.term, cmd });
  s.seq++;
  s.quietFor = 0;
  s.note = `${name(l.id)} ghi ${cmd} vào log của nó. Mục này chưa commit cho tới khi quá bán node có bản sao.`;
  return s;
}

export function setAlive(prev: RaftState, id: number, alive: boolean): RaftState {
  const s = clone(prev);
  const n = s.nodes[id];
  n.alive = alive;
  n.role = 'follower';
  n.votes = [];
  n.timer = electionTimeout(id, n.term);
  s.quietFor = 0;
  s.note = alive ? `${name(id)} chạy lại với term ${n.term} và log cũ đọc từ đĩa.` : `${name(id)} chết. Các node khác chưa biết, chúng chỉ thấy heartbeat ngừng tới.`;
  return s;
}

/** Cắt mạng 2|3: leader hiện tại ở phía 2 node, để thấy vì sao phía ít không commit được. */
export function cut(prev: RaftState): RaftState {
  const s = clone(prev);
  const lead = mainLeader(s)?.id ?? 0;
  const mate = s.nodes.find((n) => n.id !== lead)!.id;
  s.group = s.nodes.map((n) => (n.id === lead || n.id === mate ? 0 : 1));
  s.quietFor = 0;
  s.note = `Mạng đứt: ${name(lead)} và ${name(mate)} ở một phía, ba node còn lại ở phía kia. Không node nào chết.`;
  return s;
}

export function heal(prev: RaftState): RaftState {
  const s = clone(prev);
  s.group = s.group.map(() => 0);
  s.quietFor = 0;
  s.note = 'Mạng nối lại. Node có term thấp sẽ gặp term cao hơn.';
  return s;
}

export const isCut = (s: RaftState): boolean => s.group.some((g) => g !== s.group[0]);
