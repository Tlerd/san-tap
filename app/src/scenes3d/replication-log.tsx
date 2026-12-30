import React from 'react';
import { Btn, Row, Segmented, Toggle, Txt } from '../ui';
import { V, type FlowHandle, type Paint, type THREE } from './engine';
import {
  ARRIVALS,
  bestReplica,
  capacity,
  causalOk,
  editCenter,
  editSite,
  lost,
  piling,
  poolSeconds,
  readMine,
  settledLag,
  splitBrain,
  startFailover,
  startLag,
  startMulti,
  sync,
  tick,
  timeline,
  write,
  type Failover,
  type Hot,
  type Lag,
  type Multi,
  type Order,
  type RepMode,
} from './logic/replication-log';
import { partsKit, repaint, wire } from './logic/scene-parts';
import { defineScene } from './types';

type S = { mode: RepMode; flows: boolean; lag: Lag; fail: Failover; skew: number; order: Order; multi: Multi; hot: Hot };

const MODES: { value: RepMode; label: string }[] = [
  { value: 'lag', label: 'Độ trễ' },
  { value: 'failover', label: 'Failover' },
  { value: 'clock', label: 'Đồng hồ' },
  { value: 'multi', label: 'Hai nơi ghi' },
  { value: 'hot', label: 'Dòng nóng' },
];
const WHO = { a: 'replica-a', b: 'replica-b', primary: 'primary' };
const nf = (n: number) => n.toLocaleString('vi-VN', { maximumFractionDigits: 2 });
const SLOTS = 8;

export const scene = defineScene<S>({
  model: 'replication-log',
  init: (p) => ({
    mode: MODES.some((m) => m.value === p.mode) ? (p.mode as RepMode) : 'lag',
    flows: true,
    lag: startLag(),
    fail: startFailover(),
    skew: -1.8,
    order: 'clock',
    multi: startMulti(),
    hot: { hold: 50, buckets: 1, selling: true },
  }),
  viewKey: (s) => s.mode,
  reveal: (s, id) => {
    const by: Record<RepMode, string[]> = {
      lag: ['app', 'primary', 'replica-a', 'replica-b', 'wal'],
      failover: ['app', 'primary', 'replica-a', 'replica-b', 'wal'],
      clock: ['primary', 'replica-a', 'replica-b'],
      multi: ['replica-a', 'replica-b'],
      hot: ['app', 'primary', 'row'],
    };
    return by[s.mode].includes(id) ? s : { ...s, mode: id === 'row' ? 'hot' : 'lag' };
  },
  sim: {
    step: (s) => ({ ...s, lag: tick(s.lag) }),
    ms: 1100,
    settled: (s) => s.mode !== 'lag' || settledLag(s.lag),
    shown: (s) => s.mode === 'lag',
  },
  build(e) {
    e.sheet(13.4, 9.4, { y: -0.1 });
    const extraNames = ['node:trayA', 'node:trayB', 'node:fence'];
    const extras = extraNames.map((n) => e.node(n)!);
    const [trayA, trayB, fence] = extras;
    const kit = partsKit(
      e,
      {
        app: { at: [-5.6, 2.1, -2.2], label: 'App' },
        primary: { at: [0, 2.0, -2.9], label: 'primary' },
        'replica-a': { at: [-2.9, 2.0, 0.9], label: 'replica-a' },
        'replica-b': { at: [2.9, 2.0, 0.9], label: 'replica-b' },
        wal: { at: [2.4, 0.4, -1.45], label: 'WAL' },
        row: { at: [0, 1.0, 2.4], label: 'Dòng kho' },
      },
      extras,
    );
    const { must, show } = kit;
    const one = must('node:one');
    const four = must('node:four');
    const hands = [0, 1, 2].map((i) => must(`node:hand${i}`));

    // Các mục nhật ký trên ba băng WAL.
    const lanes: [number, number][] = [[0, -1.45], [-2.9, 2.4], [2.9, 2.4]];
    const blocks = lanes.map(([cx, z]) => Array.from({ length: SLOTS }, (_, i) => e.box(0.36, 0.26, 0.56, 'court', { x: cx - 1.75 + i * 0.5, y: 0.1, z, r: 0.06 })));
    const paintBlock = (m: THREE.Mesh, p: Paint | null) => {
      m.visible = p !== null;
      if (p) m.material = e.mat(p);
    };
    // Thẻ sự kiện (đồng hồ), bản ghi (hai nơi ghi) và người đang chờ khóa (dòng nóng).
    const cards = [0, 1, 2].map((i) => e.box(2.3, 0.14, 1.0, 'base2', { x: (i - 1) * 3.0, z: 3.4 }));
    const recs = [-2.9, 2.9].map((x) => [0, 1].map((k) => e.box(1.3, 0.14, 0.7, 'base2', { x: x + (k - 0.5) * 1.45, z: 2.6 })));
    const queue = Array.from({ length: 24 }, (_, i) => e.cyl(0.16, 0.45, 'red', { x: -5.6 + (i % 4) * 0.42, z: -0.4 + Math.floor(i / 4) * 0.42 }));

    const flow = (ch: string, i: number, color: Paint): FlowHandle => e.flow(e.flows(ch)[i], { color, on: false, width: 0.055, speed: 1.4 });
    const wr = flow('write', 0, 'mark');
    const ship = [flow('ship', 0, 'violet'), flow('ship', 1, 'violet')];
    const rd = flow('read', 0, 'court');
    const link = flow('sync', 0, 'violet');
    const hot = [0, 1, 2, 3].map((i) => flow('hot', i, 'mark'));
    const single = flow('one', 0, 'mark');

    const home = () => {
      const box = kit.home();
      const drawn = [...blocks.flat(), ...cards, ...recs.flat(), ...queue].filter((m) => m.visible);
      return drawn.length ? box.union(e.boxOf(...drawn)) : box;
    };

    const lbl = ['lsnP', 'lsnA', 'lsnB', 'c0', 'c1', 'c2', 'ra', 'rb', 'queue'];
    const at: Record<string, THREE.Vector3> = {
      lsnP: V(-2.4, 0.3, -1.45), lsnA: V(-4.7, 0.2, 3.1), lsnB: V(4.7, 0.2, 3.1),
      c0: V(-3, 0.3, 3.4), c1: V(0, 0.3, 3.4), c2: V(3, 0.3, 3.4),
      ra: V(-2.9, 0.3, 3.2), rb: V(2.9, 0.3, 3.2), queue: V(-5.0, 0.9, 0.6),
    };
    for (const id of lbl) e.label(id, ' ', at[id], { prio: 3 });
    for (const id of lbl) e.labelState(id, { on: false });
    const tag = (id: string, text: string | null, tone: 'plain' | 'court' | 'red' | 'mark' = 'plain') => {
      if (text) e.label(id, text, at[id], { tone });
      e.labelState(id, { on: !!text });
    };

    e.onFrame = () => {
      kit.syncLabels();
      return false;
    };

    let prev: S | null = null;
    const top = (id: string) => kit.labelAt[id].clone().setY(1.4);

    return {
      parts: kit.parts,
      labelAt: kit.labelAt,
      home,
      minFocus: 3.2,
      view: e.narrow ? { az: 8, el: 58 } : { az: 12, el: 46 },
      update(s, first) {
        const dur = first ? 0 : 450;
        const { mode } = s;
        const lagM = mode === 'lag';
        const failM = mode === 'failover';
        const clockM = mode === 'clock';
        const multiM = mode === 'multi';
        const hotM = mode === 'hot';
        const f = s.fail;
        const split = splitBrain(f);

        show('app', lagM || failM || hotM);
        show(
          'primary',
          !multiM,
          clockM ? 'Đặt sân' : failM && f.dead ? (f.oldBack ? (f.fenced ? 'máy cũ: bị chặn' : 'máy cũ vẫn nhận ghi') : 'primary đã chết') : 'primary',
          failM && f.dead && (!f.oldBack || split) ? 'red' : null,
        );
        for (const k of ['a', 'b'] as const) {
          const id = `replica-${k}`;
          const chosen = failM && f.chosen === k;
          const text = clockM ? (k === 'a' ? 'Thanh toán' : 'Thông báo') : multiM ? (k === 'a' ? 'Máy tại sân' : 'Trung tâm') : chosen ? 'primary mới' : id;
          show(id, !hotM, text, chosen ? 'court' : null);
        }
        repaint(e, kit.parts.primary, failM && f.dead && !split ? 'base3' : null);
        show('wal', lagM || failM);
        trayA.visible = trayB.visible = lagM || failM;
        show('row', hotM, `Dòng kho: ${nf(capacity(s.hot))} đơn/giây`, piling(s.hot) > 0 ? 'red' : 'court');
        one.visible = hotM && s.hot.buckets === 1;
        four.visible = hotM && s.hot.buckets === 4;
        fence.visible = failM && f.fenced;

        // Băng WAL: xanh là đã áp dụng, vàng là đã nhận chưa áp dụng.
        const head = lagM ? s.lag.head : f.head;
        const base = Math.max(0, head - SLOTS);
        const chosenPos = f.chosen ? f[f.chosen] : head;
        blocks.forEach((lane, li) => {
          const rep = li === 1 ? 'a' : 'b';
          lane.forEach((m, i) => {
            const lsn = base + i + 1;
            let p: Paint | null = null;
            if (lagM) {
              if (li === 0) p = lsn <= head ? 'violet' : null;
              else p = lsn <= s.lag[rep].replay ? 'court' : lsn <= s.lag[rep].recv ? 'mark' : null;
            } else if (failM) {
              if (li === 0) p = lsn <= head ? (f.chosen && lsn > chosenPos ? 'red' : 'violet') : null;
              else p = lsn <= f[rep] ? 'court' : null;
            }
            paintBlock(m, p);
          });
        });
        tag('lsnP', lagM || failM ? `LSN ${head}` : null);
        tag('lsnA', lagM ? `áp dụng ${s.lag.a.replay}` : failM ? `nhận ${f.a}` : null, lagM && s.lag.a.replay < head ? 'mark' : 'plain');
        tag('lsnB', lagM ? `áp dụng ${s.lag.b.replay}` : failM ? `nhận ${f.b}` : null, lagM && s.lag.b.replay < head ? 'mark' : 'plain');

        hands.forEach((h, i) => {
          const to = clockM && i === 1 ? -s.skew * 0.8 : 0;
          const from = h.rotation.z;
          e.animate(h, 'turn', dur, (k) => (h.rotation.z = from + (to - from) * k));
        });

        const rows = timeline(s.skew, s.order);
        const good = causalOk(rows);
        cards.forEach((card, i) => {
          card.visible = clockM;
          card.material = e.mat(!good && i === 0 ? 'redSoft' : 'base2');
          const r = rows[i];
          const stamp = s.order === 'clock' ? `${nf(r.shown)} s` : `số ${r.lamport}`;
          tag(`c${i}`, clockM ? `${i + 1}. ${r.what} (${stamp})` : null, !good && i === 0 ? 'red' : 'plain');
        });

        const m = s.multi;
        recs.forEach((pair, k) => {
          const row = k === 0 ? m.site : m.center;
          pair[0].visible = pair[1].visible = multiM;
          pair[0].material = e.mat(row.note ? 'mark' : 'base2');
          pair[1].material = e.mat(row.phone ? 'court' : 'base2');
          const v = k === 0 ? m.vs : m.vc;
          tag(
            k === 0 ? 'ra' : 'rb',
            multiM ? `${row.note ? 'có ghi chú' : 'chưa ghi chú'}, SĐT ${row.phone ? 'mới' : 'cũ'}${m.vector ? ` · {sân ${v.s}, tt ${v.t}}` : ''}` : null,
          );
        });

        const waiting = hotM && s.hot.selling ? Math.min(queue.length, Math.ceil(piling(s.hot) / 12)) : 0;
        queue.forEach((q, i) => (q.visible = i < waiting));
        tag('queue', hotM && waiting ? `dư ${piling(s.hot)} lượt mỗi giây` : null, 'red');

        const reps = lagM || failM;
        const wires: Record<string, boolean> = { 'write:0': reps || hotM, 'ship:0': reps, 'ship:1': reps, 'read:0': reps, 'sync:0': multiM || failM, };
        for (let i = 0; i < 4; i++) wires[`hot:${i}`] = hotM && s.hot.buckets === 4;
        wires['one:0'] = hotM && s.hot.buckets === 1;
        for (const [name, v] of Object.entries(wires)) wire(e, name, v);
        const on = s.flows;
        wr.setOn(on && failM && (!f.dead || split));
        ship.forEach((h) => h.setOn(on && ((lagM && !settledLag(s.lag)) || (failM && !f.dead))));
        rd.setOn(on && lagM && s.lag.read?.from === 'a');
        link.setOn(on && ((multiM && m.linked) || (failM && !!f.chosen)));
        hot.forEach((h) => h.setOn(on && hotM && s.hot.selling && s.hot.buckets === 4));
        single.setOn(on && hotM && s.hot.selling && s.hot.buckets === 1);

        if (prev && !first && prev.mode === mode && lagM) {
          e.clearFly('pkt');
          if (s.lag.head > prev.lag.head) e.fly([top('app'), top('primary')], { key: 'pkt', ms: 800 });
          else if (s.lag.read && s.lag.turn !== prev.lag.turn) {
            const from = s.lag.read.from === 'primary' ? 'primary' : `replica-${s.lag.read.from}`;
            e.fly([top(from), top('app')], { key: 'pkt', ms: 800, paint: s.lag.read.fresh ? 'court' : 'red' });
          }
        } else if (prev && prev.mode !== mode) e.clearFly('pkt');
        prev = s;
        e.invalidate();
      },
    };
  },
  status: (s) => {
    if (s.mode === 'lag') {
      const l = s.lag;
      const behind = l.head - l.a.replay;
      const text = l.read
        ? l.read.fresh
          ? `Đọc từ ${WHO[l.read.from]} và thấy đơn LSN ${l.mine}.`
          : `Đọc từ ${WHO[l.read.from]} nhưng nó chưa áp dụng LSN ${l.mine}: lịch trống dù đã đặt xong. Đây là đọc cũ.`
        : behind > 0
          ? `Primary đã ghi tới ${l.head}, replica-a mới áp dụng tới ${l.a.replay}. Đọc ngay xem thấy gì, hoặc bấm "Một nhịp".`
          : `Cả hai replica đã kịp. Bấm "Ghi một đơn" rồi "Đọc lịch của tôi" ngay.`;
      return {
        text,
        tone: l.read && !l.read.fresh ? 'red' : 'court',
        counters: [
          { label: 'primary ghi tới', value: `${l.head}` },
          { label: 'replica-a trễ', value: `${behind} mục`, tone: behind ? 'mark' : undefined },
          { label: 'replica-b trễ', value: `${l.head - l.b.replay} mục` },
        ],
      };
    }
    if (s.mode === 'failover') {
      const f = s.fail;
      const text = !f.dead
        ? 'Hai replica nhận trễ khác nhau. Cho primary chết rồi chọn máy lên thay.'
        : !f.chosen
          ? `primary đã chết. replica-a nhận tới ${f.a}, replica-b tới ${f.b}. Hỏi từng máy, đừng theo thứ tự viết sẵn.`
          : splitBrain(f)
            ? 'Máy cũ bật lại mà không bị chặn, nên có hai primary cùng nhận ghi. Dữ liệu rẽ nhánh.'
            : f.oldBack
              ? 'Máy cũ bật lại nhưng đã bị chặn. Nó chỉ được quay về làm replica sau khi đồng bộ lại.'
              : `${WHO[f.chosen]} lên làm primary, mất ${lost(f)} giao dịch đã báo "xong" (ô đỏ).${f.chosen !== bestReplica(f) ? ' Máy kia nhận được nhiều hơn.' : ''}`;
      return {
        text,
        tone: splitBrain(f) || lost(f) > 1 ? 'red' : 'court',
        counters: [{ label: 'Giao dịch mất', value: f.chosen ? `${lost(f)}` : '?' }],
      };
    }
    if (s.mode === 'clock') {
      const good = causalOk(timeline(s.skew, s.order));
      return {
        text:
          s.order === 'clock'
            ? good
              ? `Đồng hồ thanh toán lệch ${nf(s.skew)} s, chưa đủ để đảo thứ tự ở đây. Lệch nhiều hơn khoảng cách giữa hai việc là đảo.`
              : 'Xếp theo giờ máy: tiền được hoàn trước khi khách hủy. Sai, vì đồng hồ thanh toán chậm 1,8 s.'
            : 'Xếp theo số Lamport: khách hủy (2) luôn đứng trước hoàn tiền (3). Hai việc cùng số 3 là đồng thời, thứ tự giữa chúng chỉ là quy ước.',
        tone: good ? 'court' : 'red',
      };
    }
    if (s.mode === 'multi') {
      const m = s.multi;
      const text = {
        none: m.linked ? 'Mạng đã nối. Bấm "Đồng bộ".' : 'Mạng đang đứt. Sửa đơn 88 ở cả hai nơi rồi nối lại mạng.',
        offline: 'Mạng còn đứt nên chưa đồng bộ được.',
        copied: 'Chỉ một bên có thay đổi mới, chép sang bên kia là đủ.',
        'lost-note': 'Người ghi sau thắng: cả dòng của trung tâm đè lên, ghi chú ở sân biến mất và không có lỗi nào trong log.',
        'lost-phone': 'Người ghi sau thắng: cả dòng ở sân đè lên, số điện thoại mới biến mất.',
        merged: 'Version vector cho biết hai lần sửa đồng thời. Chúng sửa hai cột khác nhau nên trộn được, không mất gì.',
      }[m.result];
      return { text, tone: m.result.startsWith('lost') ? 'red' : 'court' };
    }
    const h = s.hot;
    const sec = poolSeconds(h);
    return {
      text: !h.selling
        ? 'Chưa mở bán, không ai phải chờ.'
        : piling(h) > 0
          ? `Mỗi giây ${ARRIVALS} lượt tới mà chỉ xong ${nf(capacity(h))}. Pool 40 kết nối cạn sau khoảng ${nf(sec ?? 0)} giây.`
          : `Trần khóa ${nf(capacity(h))} đơn mỗi giây, đủ cho ${ARRIVALS} lượt. CPU và đĩa vẫn phải đo riêng.`,
      tone: piling(h) > 0 ? 'red' : 'court',
      counters: [
        { label: 'Trần đơn mỗi giây', value: nf(capacity(h)) },
        { label: 'Lượt dư mỗi giây', value: h.selling ? nf(piling(h)) : '0', tone: piling(h) > 0 && h.selling ? 'red' : undefined },
      ],
    };
  },
  Actions: ({ s, set }) => {
    const lag = (f: (l: Lag) => Lag) => set((v) => ({ ...v, lag: f(v.lag) }));
    const fail = (p: Partial<Failover>) => set((v) => ({ ...v, fail: { ...v.fail, ...p } }));
    const multi = (f: (m: Multi) => Multi) => set((v) => ({ ...v, multi: f(v.multi) }));
    const hot = (p: Partial<Hot>) => set((v) => ({ ...v, hot: { ...v.hot, ...p } }));
    return (
      <>
        <Segmented<RepMode> label="Chuyện cần xem" value={s.mode} onChange={(mode) => set((v) => ({ ...v, mode }))} options={MODES} />
        {s.mode === 'lag' ? (
          <>
            <Row>
              <Btn small label="Ghi một đơn" onPress={() => lag(write)} />
              <Btn small label="Đọc lịch của tôi" onPress={() => lag(readMine)} />
            </Row>
            <Toggle label="Sync: đợi replica-a áp dụng xong mới báo đặt được" value={s.lag.sync} onChange={(sync_) => lag((l) => ({ ...l, sync: sync_, read: null }))} />
            <Toggle label="Read-your-writes: chỉ đọc nơi đã tới LSN của tôi" value={s.lag.ryw} onChange={(ryw) => lag((l) => ({ ...l, ryw, read: null }))} />
            <Toggle label="replica-a đang chậm" value={s.lag.slow} onChange={(slow) => lag((l) => ({ ...l, slow }))} />
          </>
        ) : null}
        {s.mode === 'failover' ? (
          <>
            <Toggle label="Chặn máy cũ trước khi promote" value={s.fail.fenced} onChange={(fenced) => fail({ fenced })} />
            <Row>
              <Btn small label="primary chết" disabled={s.fail.dead} onPress={() => fail({ dead: true })} />
              <Btn small label="Promote replica-a" disabled={!s.fail.dead || !!s.fail.chosen} onPress={() => fail({ chosen: 'a' })} />
              <Btn small label="Promote replica-b" disabled={!s.fail.dead || !!s.fail.chosen} onPress={() => fail({ chosen: 'b' })} />
              <Btn small label="Máy cũ bật lại" disabled={!s.fail.chosen || s.fail.oldBack} onPress={() => fail({ oldBack: true })} />
              <Btn small label="Hôm khác" a11y="Đổi độ trễ của hai replica" onPress={() => set((v) => ({ ...v, fail: { ...startFailover(), a: v.fail.b, b: v.fail.a, fenced: v.fail.fenced } }))} />
              <Btn small kind="quiet" label="Làm lại" onPress={() => fail(startFailover())} />
            </Row>
          </>
        ) : null}
        {s.mode === 'clock' ? (
          <>
            <Txt v="small" tone="muted">Đồng hồ máy thanh toán</Txt>
            <Segmented label="Đồng hồ máy thanh toán" value={String(s.skew)} onChange={(x) => set((v) => ({ ...v, skew: Number(x) }))} options={[{ value: '0', label: 'Đúng giờ' }, { value: '-0.3', label: 'Chậm 0,3 s' }, { value: '-1.8', label: 'Chậm 1,8 s' }]} />
            <Segmented<Order> label="Xếp lịch sử theo" value={s.order} onChange={(order) => set((v) => ({ ...v, order }))} options={[{ value: 'clock', label: 'Giờ máy' }, { value: 'lamport', label: 'Số Lamport' }]} />
          </>
        ) : null}
        {s.mode === 'multi' ? (
          <>
            <Row>
              <Btn small label="Sân thêm ghi chú" onPress={() => multi(editSite)} />
              <Btn small label="Khách đổi SĐT ở trung tâm" onPress={() => multi(editCenter)} />
              <Btn small label="Đồng bộ" onPress={() => multi(sync)} />
              <Btn small kind="quiet" label="Làm lại" onPress={() => multi((m) => ({ ...startMulti(), vector: m.vector }))} />
            </Row>
            <Toggle label="Mạng đã nối lại" value={s.multi.linked} onChange={(linked) => multi((m) => ({ ...m, linked, result: 'none' }))} />
            <Toggle label="Dùng version vector thay cho người ghi sau thắng" value={s.multi.vector} onChange={(vector) => multi((m) => ({ ...m, vector }))} />
          </>
        ) : null}
        {s.mode === 'hot' ? (
          <>
            <Txt v="small" tone="muted">Mỗi đơn giữ khóa dòng</Txt>
            <Segmented label="Thời gian giữ khóa" value={String(s.hot.hold)} onChange={(x) => hot({ hold: Number(x) as Hot['hold'] })} options={[{ value: '50', label: '50 ms' }, { value: '5', label: '5 ms' }]} />
            <Segmented label="Số ngăn kho" value={String(s.hot.buckets)} onChange={(x) => hot({ buckets: Number(x) as Hot['buckets'] })} options={[{ value: '1', label: '1 dòng' }, { value: '4', label: '4 ngăn' }]} />
            <Toggle label="Đang mở bán (300 lượt mỗi giây)" value={s.hot.selling} onChange={(selling) => hot({ selling })} />
          </>
        ) : null}
        <Toggle label="Hiện dòng tín hiệu" value={s.flows} onChange={(flows) => set((v) => ({ ...v, flows }))} />
      </>
    );
  },
});
