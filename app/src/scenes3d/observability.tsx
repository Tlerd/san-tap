import React from 'react';
import { Btn, Row, Segmented, Toggle, Txt } from '../ui';
import { V, type FlowHandle, type Paint } from './engine';
import {
  act,
  alertOf,
  burnRate,
  goneLines,
  logOutcome,
  poolBusy,
  seriesCount,
  spans,
  startIncident,
  totalMs,
  type Incident,
  type IncidentAction,
  type LogState,
  type ObsMode,
  type Slow,
} from './logic/observability';
import { partsKit, repaint, wire } from './logic/scene-parts';
import { defineScene } from './types';

type S = {
  mode: ObsMode;
  flows: boolean;
  slow: Slow;
  propagate: boolean;
  errPct: number;
  userLabel: boolean;
  log: LogState;
  inc: Incident;
};

const MODES: { value: ObsMode; label: string }[] = [
  { value: 'trace', label: 'Ba tín hiệu' },
  { value: 'log', label: 'Log bị xóa' },
  { value: 'incident', label: 'Ứng phó' },
];

const nf = (n: number) => n.toLocaleString('vi-VN');
const ALERT_TEXT = { none: 'im lặng', ticket: 'mở ticket', 'page-slow': 'gọi người trực (cửa sổ 6 giờ)', 'page-fast': 'gọi người trực ngay' };

export const scene = defineScene<S>({
  model: 'observability',
  init: (p) => ({
    mode: p.mode === 'log' || p.mode === 'incident' ? p.mode : 'trace',
    flows: true,
    slow: p.slow === 'pool' || p.slow === 'pay' ? p.slow : 'none',
    propagate: p.propagate !== false,
    errPct: typeof p.errPct === 'number' ? p.errPct : 0.05,
    userLabel: false,
    log: { ship: false, chain: false, tamper: 'none' },
    inc: startIncident(),
  }),
  viewKey: (s) => s.mode,
  reveal: (s, id) => {
    const shown = s.mode === 'trace' || ['client', 'api', 'logs', 'alarm', ...(s.mode === 'log' ? ['collector'] : ['db'])].includes(id);
    return shown ? s : { ...s, mode: 'trace' };
  },
  build(e) {
    e.sheet(14, 9.5, { y: -0.1 });
    const kit = partsKit(e, {
      client: { at: [-5.5, 2.1, -1.6], label: 'Khách' },
      api: { at: [-2.7, 2.2, -1.8], label: 'API đặt sân' },
      pay: { at: [0.5, 1.9, -2.7], label: 'Thanh toán' },
      db: { at: [3.9, 1.9, -2.2], label: 'Database' },
      collector: { at: [-0.8, 1.4, 0.55], label: 'Collector' },
      logs: { at: [-4.3, 1.0, 2.1], label: 'Log' },
      metrics: { at: [-0.9, 2.2, 2.75], label: 'Metric' },
      traces: { at: [2.5, 2.2, 2.75], label: 'Trace' },
      alarm: { at: [5.3, 1.6, 1.4], label: 'Cảnh báo' },
    });
    const { must, show } = kit;

    const book = must('node:logbook');
    const bookHome = book.position.clone();
    const vault = must('node:vault');
    const lines = [0, 1, 2, 3, 4].map((i) => must(`node:line${i}`));
    const links = [0, 1, 2, 3].map((i) => must(`node:link${i}`));
    const pool = [0, 1, 2, 3, 4, 5].map((i) => must(`node:pool${i}`));
    const bars = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => must(`node:bar${i}`));
    const bars0 = bars.map((b) => b.scale.y);
    const spanNodes = [0, 1, 2, 3].map((i) => must(`node:span${i}`));
    const spanScale = spanNodes[0].scale.clone();
    const lamp = must('node:lamp');
    const key = must('node:key');
    const lock = must('node:lock');
    const snap = must('node:snap');

    const flow = (ch: string, i: number, color: Paint): FlowHandle => e.flow(e.flows(ch)[i], { color, on: false, width: 0.05, speed: 1.4 });
    const req = [flow('req', 0, 'mark'), flow('req', 1, 'mark'), flow('req', 2, 'mark')];
    const tel = [flow('tel', 0, 'violet'), flow('tel', 1, 'violet'), flow('tel', 2, 'violet')];
    const store = [flow('store', 0, 'court'), flow('store', 1, 'mint'), flow('store', 2, 'ink')];
    const alert = flow('alert', 0, 'red');

    e.label('ctx', 'traceparent', V(-1.0, 0.5, -2.75), { prio: 3, tone: 'court' });
    e.onFrame = () => {
      kit.syncLabels();
      return false;
    };

    const bar = (o: (typeof bars)[number], k: number, dur: number) => {
      const from = o.scale.y;
      e.animate(o, 'h', dur, (t) => (o.scale.y = from + (k - from) * t));
    };

    return {
      parts: kit.parts,
      labelAt: kit.labelAt,
      home: () => kit.home(),
      minFocus: 3,
      view: e.narrow ? { az: 12, el: 56 } : { az: 14, el: 44 },
      update(s, first) {
        const dur = first ? 0 : 500;
        const trace = s.mode === 'trace';
        const log = s.mode === 'log';
        const inc = s.mode === 'incident';
        const burn = burnRate(s.errPct);
        const level = trace ? alertOf(burn) : 'none';
        const out = logOutcome(s.log);

        show('client', true, inc ? 'Địa chỉ lạ' : 'Khách');
        show('api', true);
        show('pay', trace);
        show('db', trace || inc, trace ? `Database: pool ${poolBusy(s.slow)}/6` : 'Database', trace && s.slow === 'pool' ? 'red' : null);
        show('collector', trace || log);
        show('logs', true, log && out === 'detected' ? 'Log: chuỗi băm đứt' : log && !s.log.ship ? 'Log trên máy app' : 'Log', out === 'detected' && log ? 'red' : null);
        show('metrics', trace, `Metric: ${nf(seriesCount(s.userLabel))} chuỗi`, s.userLabel ? 'red' : null);
        show('traces', trace, `Trace: ${nf(totalMs(s.slow))} ms`);
        const ringing = level === 'page-fast' || level === 'page-slow' || (inc && !s.inc.locked);
        show('alarm', true, level === 'ticket' ? 'Ticket' : ringing ? 'Chuông kêu' : 'Cảnh báo', ringing ? 'red' : null);

        repaint(e, lamp, ringing ? 'red' : level === 'ticket' ? 'mark' : 'base3');
        pool.forEach((p, i) => {
          p.visible = trace;
          repaint(e, p, i < poolBusy(s.slow) ? (s.slow === 'pool' ? 'red' : 'mark') : null);
        });

        // Cột cuối là tỉ lệ lỗi hiện tại, các cột trước là vài phút đã qua.
        bars.forEach((b, i) => {
          const h = 0.18 + (i < 5 ? 0.04 * (i % 3) : ((i - 4) / 3) * Math.min(1, s.errPct / 1.5));
          bar(b, bars0[i] * h, dur);
          repaint(e, b, i >= 5 && burn >= 6 ? 'red' : i >= 5 && burn >= 1 ? 'mark' : null);
        });

        const total = totalMs(s.slow);
        spans(s.slow, s.propagate).forEach((sp, i) => {
          const n = spanNodes[i];
          n.visible = sp.own && trace;
          n.position.x = 1.1 + (sp.start / total) * 2.8;
          n.scale.x = spanScale.x * Math.max(0.06, (sp.ms / total) * 2.8);
        });

        e.label('ctx', trace ? (s.propagate ? 'traceparent đi theo' : 'mất traceparent') : '', V(-1.0, 0.5, -2.75), { tone: s.propagate ? 'court' : 'red' });

        // Chuỗi log: nằm trên máy app (cạnh API) hoặc đã đẩy ra kho riêng.
        const onApp = log && !s.log.ship;
        e.to(book, onApp ? { x: bookHome.x + 1.6, z: bookHome.z - 3.0 } : { x: bookHome.x, z: bookHome.z }, dur);
        vault.visible = log && s.log.ship;
        const gone = log ? goneLines(s.log) : inc && s.inc.damaged ? [1, 2, 4] : [];
        lines.forEach((l, i) => {
          l.visible = !gone.includes(i);
          repaint(e, l, log && out === 'detected' && i === 3 ? 'redSoft' : null);
        });
        links.forEach((l, i) => {
          l.visible = log && s.log.chain && !gone.includes(i) && !gone.includes(i + 1);
        });

        key.visible = inc && !s.inc.locked;
        lock.visible = inc && s.inc.locked;
        snap.visible = inc && s.inc.snapshot;

        const wires: Record<string, boolean> = { 'req:0': true, 'req:1': trace, 'req:2': trace || inc, 'tel:0': trace || log, 'tel:1': trace, 'tel:2': trace, 'store:0': trace || log, 'store:1': trace, 'store:2': trace, 'alert:0': trace };
        for (const [name, v] of Object.entries(wires)) wire(e, name, v);
        const on = s.flows;
        req[0].setOn(on && !(inc && s.inc.locked) && !log);
        req[1].setOn(on && trace);
        req[1].setColor(s.propagate ? 'mark' : 'red');
        req[2].setOn(on && (trace || (inc && !s.inc.locked)));
        tel[0].setOn(on && (trace || (log && s.log.ship)));
        tel[1].setOn(on && trace);
        tel[2].setOn(on && trace);
        store[0].setOn(on && (trace || (log && s.log.ship)));
        store[1].setOn(on && trace);
        store[2].setOn(on && trace);
        alert.setOn(on && level !== 'none');
        e.invalidate();
      },
    };
  },
  status: (s) => {
    if (s.mode === 'log') {
      const out = logOutcome(s.log);
      const text = {
        clean: s.log.ship ? 'Log được đẩy ngay ra kho mà app chỉ được ghi thêm. Thử đóng vai kẻ xấu xem xóa được không.' : 'Log đang nằm trên chính máy chạy app. Ai vào được máy thì sửa được. Thử xóa một dòng.',
        blocked: 'Kẻ xấu chiếm máy app nhưng kho log chỉ cho ghi thêm, nên lệnh xóa bị từ chối.',
        detected: 'Dòng giữa đã mất, nhưng mã của dòng sau không còn khớp. Chuỗi băm phát hiện được, không khôi phục được.',
        hidden: s.log.chain ? 'Cắt vài dòng cuối thì phần còn lại vẫn khớp. Phải giữ mã cuối cùng ở nơi khác.' : 'Dòng đã mất và không có gì báo cho bạn biết. Bật chuỗi băm hoặc đẩy log ra ngoài.',
      }[out];
      return { text, tone: out === 'hidden' ? 'red' : 'court' };
    }
    if (s.mode === 'incident') {
      const i = s.inc;
      const msg: Record<IncidentAction, string> = {
        wait: 'Chờ thêm một phút. Không ai chặn thì tiền vẫn đi.',
        snapshot: 'Đã chụp log và lưu mã băm. Bằng chứng còn nguyên, giờ khóa key được.',
        lock: 'Key đã khóa, tiền ngừng đi. Tìm gốc và báo cáo làm tiếp theo.',
        restart: 'Khởi động lại làm mất thứ trong bộ nhớ, và key lộ vẫn dùng được.',
        delete: 'Xóa bản ghi "rác" làm mất dấu để đếm thiệt hại, key vẫn dùng được.',
      };
      return {
        text: i.last ? msg[i.last] : '2 giờ sáng, key của đối tác đang gọi hoàn tiền từ địa chỉ lạ. Bạn làm gì trước? (số ví dụ)',
        tone: i.damaged ? 'red' : i.locked ? 'court' : 'mark',
        counters: [
          { label: 'Phút đã qua', value: `${i.minute}` },
          { label: 'Lượt hoàn tiền bị lợi dụng', value: `${i.lost}`, tone: i.lost > 24 ? 'red' : undefined },
          { label: 'Bằng chứng', value: i.damaged ? 'hỏng' : i.snapshot ? 'đã chụp' : 'chưa chụp', tone: i.damaged ? 'red' : undefined },
        ],
      };
    }
    const burn = burnRate(s.errPct);
    const level = alertOf(burn);
    const why =
      s.slow === 'pool'
        ? 'Trace cho thấy 3.000 ms là chờ kết nối, không phải query. Sửa query sẽ không giúp.'
        : s.slow === 'pay'
          ? s.propagate
            ? 'Span thanh toán dài nhất: thời gian mất ở dịch vụ sau.'
            : 'Thanh toán chậm, nhưng không có traceparent nên span của nó nằm ở trace khác. Trace này đứt.'
          : s.propagate
            ? 'Một trace id đi qua cả hai dịch vụ, nên log và span ghép được với nhau.'
            : 'Không chuyền traceparent: không biết log thanh toán nào thuộc lượt đặt này.';
    return {
      text: `${s.userLabel ? 'Nhãn user_id làm mỗi người thành một chuỗi số liệu riêng. ' : ''}${why} Burn rate ${nf(burn)}: ${ALERT_TEXT[level]}.`,
      tone: level === 'page-fast' || s.userLabel ? 'red' : 'court',
      counters: [
        { label: 'Burn rate (SLO 99,9%)', value: nf(burn), tone: level === 'page-fast' || level === 'page-slow' ? 'red' : undefined },
        { label: 'Một lượt đặt', value: `${nf(totalMs(s.slow))} ms` },
        { label: 'Chuỗi số liệu', value: nf(seriesCount(s.userLabel)) },
      ],
    };
  },
  Actions: ({ s, set }) => {
    const log = (p: Partial<LogState>) => set((v) => ({ ...v, log: { ...v.log, ...p } }));
    const go = (a: IncidentAction) => set((v) => ({ ...v, inc: act(v.inc, a) }));
    return (
      <>
        <Segmented<ObsMode> label="Chuyện cần xem" value={s.mode} onChange={(mode) => set((v) => ({ ...v, mode }))} options={MODES} />
        {s.mode === 'trace' ? (
          <>
            <Txt v="small" tone="muted">Chỗ chậm</Txt>
            <Segmented<Slow> label="Chỗ chậm" value={s.slow} onChange={(slow) => set((v) => ({ ...v, slow }))} options={[{ value: 'none', label: 'Không' }, { value: 'pool', label: 'Chờ pool' }, { value: 'pay', label: 'Thanh toán' }]} />
            <Txt v="small" tone="muted">Tỉ lệ lỗi đặt sân (số ví dụ)</Txt>
            <Segmented label="Tỉ lệ lỗi đặt sân" value={String(s.errPct)} onChange={(x) => set((v) => ({ ...v, errPct: Number(x) }))} options={[{ value: '0.05', label: '0,05%' }, { value: '0.3', label: '0,3%' }, { value: '0.8', label: '0,8%' }, { value: '1.5', label: '1,5%' }]} />
            <Toggle label="Chuyền traceparent sang thanh toán" value={s.propagate} onChange={(propagate) => set((v) => ({ ...v, propagate }))} />
            <Toggle label="Gắn nhãn user_id vào metric (10.000 người)" value={s.userLabel} onChange={(userLabel) => set((v) => ({ ...v, userLabel }))} />
          </>
        ) : null}
        {s.mode === 'log' ? (
          <>
            <Toggle label="Đẩy log ra kho chỉ cho ghi thêm" value={s.log.ship} onChange={(ship) => log({ ship, tamper: 'none' })} />
            <Toggle label="Nối các dòng bằng chuỗi băm" value={s.log.chain} onChange={(chain) => log({ chain })} />
            <Row>
              <Btn small label="Xóa một dòng ở giữa" onPress={() => log({ tamper: 'middle' })} />
              <Btn small label="Cắt hai dòng cuối" onPress={() => log({ tamper: 'tail' })} />
              <Btn small kind="quiet" label="Làm lại" onPress={() => log({ tamper: 'none' })} />
            </Row>
          </>
        ) : null}
        {s.mode === 'incident' ? (
          <Row>
            <Btn small label="Chụp log (2′)" onPress={() => go('snapshot')} />
            <Btn small label="Khóa key (2′)" onPress={() => go('lock')} />
            <Btn small label="Khởi động lại (3′)" onPress={() => go('restart')} />
            <Btn small label="Xóa bản ghi lạ (2′)" onPress={() => go('delete')} />
            <Btn small label="Đợi 1′" onPress={() => go('wait')} />
            <Btn small kind="quiet" label="Làm lại" onPress={() => set((v) => ({ ...v, inc: startIncident() }))} />
          </Row>
        ) : null}
        <Toggle label="Hiện dòng tín hiệu" value={s.flows} onChange={(flows) => set((v) => ({ ...v, flows }))} />
      </>
    );
  },
});
