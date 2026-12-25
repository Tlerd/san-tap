import React, { useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '../../theme';
import { Btn, Caption, Panel, Toggle, Txt } from '../../ui';
import { Controls, Slider, useCursor } from '../b/kit';
import { END, LAT, LONG_TIMEOUT, OUTAGE, simulate, summary, type Method } from './realtime-compare.logic.ts';

const METHODS: { id: Method; name: string; ask: string }[] = [
  { id: 'short', name: 'Short polling', ask: 'request' },
  { id: 'long', name: 'Long polling', ask: 'request' },
  { id: 'sse', name: 'SSE', ask: 'lần mở kết nối' },
  { id: 'ws', name: 'WebSocket', ask: 'lần mở kết nối' },
];

export function RealtimeCompare() {
  const { c } = useTheme();
  const [seed, setSeed] = useState(1);
  const [interval, setIntervalS] = useState(3);
  const [drop, setDrop] = useState(false);
  const [resume, setResume] = useState(true);
  const cfg = { seed, interval, drop, resume };
  const { at, runner, reset } = useCursor(END, JSON.stringify(cfg), 350);
  const runs = METHODS.map((m) => ({ ...m, r: simulate(m.id, cfg), s: summary(simulate(m.id, cfg), at) }));
  const pct = (t: number) => `${(t / END) * 100}%` as const;
  const [short, long, sse, ws] = runs;

  let text = 'Cùng 5 sự kiện cho cả bốn cách. Bấm Chạy để xem mỗi cách hỏi server bao nhiêu lần và nhận chậm bao lâu.';
  if (at >= END)
    text = drop
      ? `Mất mạng ${OUTAGE.from} tới ${OUTAGE.to}s. Polling gửi id cuối nên hỏi lại là đủ. ${resume ? 'SSE và WebSocket nối lại kèm id cuối, server phát bù nên không mất gì, chỉ nhận trễ.' : `SSE và WebSocket nối lại không kèm id: mất ${sse.s.lost} sự kiện mà không hề báo lỗi.`}`
      : `Short polling gửi ${short.s.requests} request, ${short.s.wasted} lần về tay không, trễ trung bình ${short.s.delay!.toFixed(1)}s. Long polling ${long.s.requests} request. SSE và WebSocket chỉ mở 1 kết nối, trễ ${ws.s.delay!.toFixed(1)}s.`;
  else if (at > 0) text = drop && at > OUTAGE.from && at <= OUTAGE.to ? 'Đang mất mạng: sự kiện vẫn sinh ra ở server nhưng không tới được client.' : `Giây ${at}. Server giữ request của long polling tới khi có tin, còn short polling cứ ${interval}s hỏi một lần.`;

  return (
    <Panel>
      <Slider label="Short polling hỏi mỗi" min={1} max={10} value={interval} onChange={setIntervalS} format={(v) => `${v}s`} />
      <Toggle label={`Rớt mạng từ giây ${OUTAGE.from} tới ${OUTAGE.to}`} value={drop} onChange={setDrop} />
      <Toggle label="Nối lại có gửi id cuối (Last-Event-ID) và server phát bù" value={resume} onChange={setResume} />
      <Controls runner={runner} onReset={reset} stepLabel="Thêm 1s" />
      <Btn small label="Đổi sự kiện" onPress={() => setSeed((v) => v + 1)} style={{ alignSelf: 'flex-start' }} />
      <Txt v="small" tone="muted">{`Trục 0 tới ${END}s, đang ở giây ${at}. ▼ sự kiện ở server, │ request có dữ liệu, ○ request về tay không, ✗ request hỏng, ● client nhận.`}</Txt>
      {runs.map((m) => (
        <View key={m.id} style={{ gap: 2 }}>
          <Txt v="small" strong>{m.name}</Txt>
          <View style={{ height: 48, marginHorizontal: 8, backgroundColor: c.sunken, borderRadius: 3 }} accessible accessibilityLabel={`${m.name}: ${m.s.requests} request, nhận ${m.s.delivered} sự kiện`}>
            {drop ? <View style={{ position: 'absolute', left: pct(OUTAGE.from), width: pct(OUTAGE.to - OUTAGE.from), top: 0, bottom: 0, backgroundColor: c.redSoft, borderLeftWidth: 1, borderRightWidth: 1, borderColor: c.red }} /> : null}
            {[
              ...m.r.deliveries.filter((d) => d.at <= at).map((d) => ({ t: d.at, y: 0, s: '▼', k: `e${d.id}` })),
              ...m.r.requests.filter((q) => q.at <= at).map((q, i) => ({ t: q.at, y: 16, s: q.failed ? '✗' : q.empty ? '○' : '│', k: `q${i}` })),
              ...m.r.deliveries.filter((d) => d.got !== null && d.got <= at + LAT * 3).map((d) => ({ t: d.got!, y: 31, s: '●', k: `g${d.id}` })),
            ].map((x) => (
              <Txt key={x.k} style={{ position: 'absolute', left: pct(Math.min(x.t, END)), top: x.y, marginLeft: -5, fontSize: 11, lineHeight: 16 }}>
                {x.s}
              </Txt>
            ))}
          </View>
          <Txt v="small">{`${m.s.requests} ${m.ask}, ${m.s.wasted} về tay không, nhận ${m.s.delivered}/5, trễ TB ${m.s.delay === null ? 'chưa có' : `${m.s.delay.toFixed(1)}s`}${m.s.lost ? `, mất ${m.s.lost}` : ''}`}</Txt>
        </View>
      ))}
      <Caption tone={at >= END && sse.s.lost ? 'red' : 'mark'}>{text}</Caption>
      <Txt v="small" tone="muted">
        {`Đơn giản hóa: mỗi chiều mạng ${LAT}s, long polling hết hạn sau ${LONG_TIMEOUT}s, nối lại 1s sau khi có mạng, không đếm heartbeat và không backoff. Trình duyệt tự gửi Last-Event-ID cho SSE, còn WebSocket thì bạn phải tự viết; cả hai vẫn cần server lưu sự kiện.`}
      </Txt>
    </Panel>
  );
}
