/** Luật của cảnh hàng đợi tin: thuần, không vẽ. Mỗi nhịp là một lần `step`. */

export type MqMode = 'log' | 'order' | 'load' | 'replay' | 'dedupe' | 'outbox';
export type MqCfg = {
  mode: MqMode;
  kind: 'log' | 'queue';
  groups: 1 | 2;
  keyed: boolean;
  check: boolean;
  consumers: 1 | 2 | 3 | 4;
  split: boolean;
  dedupe: boolean;
  outbox: boolean;
};
export type Msg = { id: number; court: number; v: number; dup?: boolean };
export type MqRun = {
  key: string;
  t: number;
  lanes: Msg[][];
  /** Vị trí kế tiếp mỗi nhóm sẽ đọc, theo từng partition. */
  a: number[];
  b: number[];
  made: number;
  ver: Record<number, number>;
  copy: Record<number, number>;
  back: number;
  skipped: number;
  seen: number[];
  counted: number;
  total: number;
  mails: number;
  orders: number;
  got: number;
  lost: number;
  points: number;
  pending: number | null;
  phase: number;
  note: string;
  bad: boolean;
};
export type MqState = MqCfg & { run?: MqRun };

export const COURTS = [3, 5, 7];
/** Thứ tự sân được đặt, lặp lại: cố định để lần chạy nào cũng giống nhau. */
const PICK = [3, 5, 7, 3, 3, 5, 7, 3, 5, 5, 7, 3];

export const mqDefaults: MqCfg = { mode: 'log', kind: 'log', groups: 1, keyed: true, check: false, consumers: 3, split: false, dedupe: false, outbox: true };

export function mqKey(s: MqCfg): string {
  return [s.mode, s.kind, s.groups, s.keyed, s.check, s.consumers, s.split, s.dedupe, s.outbox].join('|');
}

const INTRO: Record<MqMode, string> = {
  log: 'Bấm Một nhịp: producer gửi một tin, mỗi consumer lấy một tin trong partition của mình.',
  order: 'Consumer giữa chạy chậm hơn hai consumer kia. Bấm Chạy rồi xem bản sao của từng sân có lùi phiên bản không.',
  load: 'Mỗi nhịp có 2 tin vào, mỗi consumer làm xong 1 tin. Chọn số consumer rồi bấm Chạy.',
  replay: 'Log đã có 9 tin trả cọc, bảng doanh thu đang rỗng. Bấm Chạy để dựng bảng từ log.',
  dedupe: 'Cứ 3 tin thì có 1 tin được giao lại. Bấm Chạy và so số đếm được với số thật.',
  outbox: 'Cứ 2 đơn thì tiến trình chết một lần, đúng vào khe giữa hai lần ghi. Bấm Một nhịp để xem.',
};

export function mqFresh(s: MqCfg): MqRun {
  const run: MqRun = {
    key: mqKey(s), t: 0, lanes: [[], [], []], a: [0, 0, 0], b: [0, 0, 0], made: 0, ver: {}, copy: {}, back: 0, skipped: 0,
    seen: [], counted: 0, total: 0, mails: 0, orders: 0, got: 0, lost: 0, points: 0, pending: null, phase: 0, note: INTRO[s.mode], bad: false,
  };
  if (s.mode === 'replay') for (let i = 0; i < 9; i++) push(run, s, PICK[i]);
  return run;
}

export function mqRun(s: MqState): MqRun {
  return s.run && s.run.key === mqKey(s) ? s.run : mqFresh(s);
}

function laneOf(s: MqCfg, m: Msg): number {
  return s.mode === 'order' && !s.keyed ? (m.id - 1) % 3 : COURTS.indexOf(m.court);
}

function push(run: MqRun, s: MqCfg, court: number): Msg {
  const id = ++run.made;
  const v = (run.ver[court] ?? 0) + 1;
  run.ver[court] = v;
  const m = { id, court, v };
  run.lanes[laneOf(s, m)].push(m);
  return m;
}

export function mqLag(run: MqRun): number {
  return run.lanes.reduce((n, l, i) => n + l.length - run.a[i], 0);
}

export function mqSettled(s: MqState): boolean {
  const r = mqRun(s);
  if (s.mode === 'replay') return mqLag(r) === 0;
  if (s.mode === 'outbox') return r.orders >= 8 && r.phase === 0;
  return r.t >= 16 && mqLag(r) === 0 ? true : r.t >= 30;
}

export function mqStep(s: MqState): MqState {
  if (mqSettled(s)) return s;
  const prev = mqRun(s);
  const run: MqRun = {
    ...prev, lanes: prev.lanes.map((l) => l.slice()), a: prev.a.slice(), b: prev.b.slice(),
    ver: { ...prev.ver }, copy: { ...prev.copy }, seen: prev.seen.slice(), t: prev.t + 1, bad: false,
  };
  if (s.mode === 'outbox') stepOutbox(s, run);
  else if (s.mode === 'replay') stepReplay(s, run);
  else stepFlow(s, run);
  return { ...s, run };
}

function stepFlow(s: MqState, run: MqRun) {
  const producing = run.t <= 16;
  const per = s.mode === 'load' ? 2 : 1;
  let sent: Msg | null = null;
  if (producing) for (let k = 0; k < per; k++) sent = push(run, s, PICK[run.made % PICK.length]);

  const took: Msg[] = [];
  const workers = s.mode === 'load' ? s.consumers : 3;
  for (let w = 0; w < workers; w++) {
    // Consumer giữa chậm hơn khi đang xem chuyện thứ tự.
    if (s.mode === 'order' && w === 1 && run.t % 4 !== 0) continue;
    // Chọn trong các partition của mình cái đang tồn nhiều nhất.
    let lane = -1;
    for (let l = 0; l < 3; l++) {
      if (l % workers !== w) continue;
      if (run.lanes[l].length > run.a[l] && (lane < 0 || run.lanes[l].length - run.a[l] > run.lanes[lane].length - run.a[lane])) lane = l;
    }
    if (lane < 0) continue;
    const m = run.lanes[lane][run.a[lane]];
    run.a[lane] += 1;
    took.push(m);
  }
  if (s.groups === 2 && run.t % 2 === 0) {
    for (let l = 0; l < 3; l++) if (run.lanes[l].length > run.b[l]) run.b[l] += 1;
  }

  if (s.mode === 'order') {
    let note = sent ? `Gửi "sân ${sent.court}, phiên bản ${sent.v}". ` : 'Hết tin mới. ';
    for (const m of took) {
      const have = run.copy[m.court] ?? 0;
      if (m.v > have) run.copy[m.court] = m.v;
      else if (s.check) {
        run.skipped += 1;
        note += `Tin sân ${m.court} v${m.v} đến muộn, bị bỏ vì bản sao đã ở v${have}. `;
      } else {
        run.copy[m.court] = m.v;
        run.back += 1;
        run.bad = true;
        note += `Sân ${m.court} lùi từ v${have} về v${m.v}: tin cũ đè tin mới. `;
      }
    }
    run.note = note + (s.keyed ? 'Cùng key sân thì cùng partition, nên giữ đúng thứ tự.' : '');
    return;
  }

  if (s.mode === 'dedupe') {
    let note = '';
    for (const m of took) {
      const again = m.id % 3 === 0;
      for (let k = 0; k < (again ? 2 : 1); k++) {
        if (s.dedupe && run.seen.includes(m.id)) {
          run.skipped += 1;
          note = `Tin #${m.id} được giao lại. ID đã thấy rồi nên bỏ qua.`;
          continue;
        }
        run.seen.push(m.id);
        run.counted += 1;
        if (k === 1) {
          run.bad = true;
          note = `Tin #${m.id} được giao lại và bị đếm lần hai. Số đếm cao hơn số thật.`;
        }
      }
    }
    run.total += took.length;
    run.note = note || 'Consumer đếm từng tin theo đúng luật đếm.';
    return;
  }

  if (s.mode === 'load') {
    const lag = mqLag(run);
    const idle = s.consumers > 3 ? ' Consumer thứ tư ngồi không vì chỉ có 3 partition.' : '';
    run.bad = lag >= 6;
    run.note = `${producing ? '2 tin vào' : 'Không còn tin mới'}, ${took.length} tin làm xong. Lag (tin chưa làm) là ${lag}.${idle}`;
    return;
  }

  const who = sent ? `Producer gửi đơn sân ${sent.court} vào P${COURTS.indexOf(sent.court)}. ` : 'Producer đã ngừng gửi. ';
  if (s.kind === 'queue') run.note = `${who}${took.length} việc làm xong, được ack và xoá khỏi queue.`;
  else if (s.groups === 2) run.note = `${who}Hai group đọc cùng log, mỗi group nhớ offset riêng. Producer không biết có bao nhiêu bên nghe.`;
  else run.note = `${who}Consumer đọc xong thì dời offset. Tin vẫn nằm đó tới hết hạn giữ.`;
}

function stepReplay(s: MqState, run: MqRun) {
  for (let l = 0; l < 3; l++) {
    if (run.lanes[l].length <= run.a[l]) continue;
    run.a[l] += 1;
    run.total += 100;
    if (!s.split) run.mails += 1;
  }
  run.bad = !s.split && run.mails > 0;
  const done = mqLag(run) === 0;
  run.note = s.split
    ? `Group dựng bảng cộng doanh thu từ log: ${run.total}.000đ. Nó không gửi thư, nên chạy lại bao nhiêu lần cũng được.${done ? ' Bảng đã đuổi kịp.' : ''}`
    : `Handler vừa cộng tiền vừa gửi thư. Phát lại đã gửi lại ${run.mails} thư cho khách.`;
}

/** Một đơn đi qua: ghi database, gửi tin, rồi (nếu có outbox) đánh dấu đã gửi. */
function stepOutbox(s: MqState, run: MqRun) {
  const id = run.phase === 0 ? run.orders + 1 : run.orders;
  const crash = id % 2 === 0;
  const deliver = () => {
    const m = { id, court: COURTS[id % 3], v: 1, dup: run.seen.includes(id) };
    run.lanes[COURTS.indexOf(m.court)].push(m);
    for (let l = 0; l < 3; l++) run.a[l] = run.lanes[l].length;
    run.got += 1;
    if (run.seen.includes(id)) {
      if (s.dedupe) return 'skip';
    } else run.seen.push(id);
    run.points += 1;
    return m.dup ? 'twice' : 'ok';
  };
  if (run.phase === 0) {
    run.orders = id;
    run.phase = 1;
    run.pending = s.outbox ? id : null;
    run.note = s.outbox ? `Đơn #${id} và dòng outbox "chờ gửi" được ghi trong cùng một transaction.` : `Đơn #${id} đã commit vào database. Tin chưa gửi.`;
    return;
  }
  if (!s.outbox) {
    run.phase = 0;
    if (crash) {
      run.lost += 1;
      run.bad = true;
      run.note = `Tiến trình chết sau COMMIT, trước khi gửi. Đơn #${id} đã lưu nhưng tin mất hẳn.`;
    } else {
      deliver();
      run.note = `Gửi tin đơn #${id} thành công.`;
    }
    return;
  }
  if (run.phase === 1) {
    const r = deliver();
    if (crash) {
      run.phase = 2;
      run.bad = true;
      run.note = `Relay gửi tin đơn #${id} rồi chết trước khi đánh dấu. Dòng outbox vẫn "chờ gửi".`;
    } else {
      run.phase = 0;
      run.pending = null;
      run.note = r === 'ok' ? `Relay gửi tin đơn #${id} rồi đánh dấu "đã gửi".` : `Relay gửi tin đơn #${id}.`;
    }
    return;
  }
  const r = deliver();
  run.phase = 0;
  run.pending = null;
  run.bad = r === 'twice';
  run.note = r === 'skip'
    ? `Relay bật lại, gửi đơn #${id} lần nữa. Bảng inbox đã có ID này nên bên nhận bỏ qua.`
    : `Relay bật lại, gửi đơn #${id} lần nữa. Không có inbox nên khách được cộng điểm hai lần.`;
}
