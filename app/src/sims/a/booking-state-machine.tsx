import React, { useState } from 'react';
import { View } from 'react-native';
import Svg, { Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { Btn, Caption, Panel, Row, Toggle, Txt } from '../../ui';
import { useTheme } from '../../theme';
import { useSvgText } from './kit';
import { EVENTS, STATUSES, apply, initial, legalMove, problems, setRaw, type State, type Status } from './booking-state-machine.logic';

const POS: Record<Status, [number, number]> = { PENDING: [4, 80], CONFIRMED: [112, 8], REJECTED: [222, 64], EXPIRED: [222, 112], CANCELLED: [222, 8] };
const BW = 94;
const BH = 30;
const EDGES: [Status, Status][] = [
  ['PENDING', 'CONFIRMED'],
  ['PENDING', 'REJECTED'],
  ['PENDING', 'EXPIRED'],
  ['PENDING', 'CANCELLED'],
  ['CONFIRMED', 'CANCELLED'],
];

export default function BookingStateMachine() {
  const { c } = useTheme();
  const text = useSvgText();
  const [open, setOpen] = useState(false);
  const [history, setHistory] = useState<State[]>([initial]);
  const s = history[history.length - 1];
  const push = (n: State) => setHistory([...history, n]);
  const bad = problems(s);
  return (
    <View style={{ gap: 12 }}>
      <Toggle
        label="Không đóng gói: code nào cũng gán được status"
        value={open}
        onChange={(v) => {
          setOpen(v);
          setHistory([initial]);
        }}
      />
      <Panel style={{ padding: 8 }}>
        <Svg width="100%" viewBox="0 0 320 150" style={{ aspectRatio: 320 / 150 }} accessibilityLabel={`Sơ đồ trạng thái, đang ở ${s.status}`}>
          {EDGES.map(([a, b]) => {
            const down = a === 'CONFIRMED';
            const x1 = POS[a][0] + (down ? BW : BW / 2 + 20);
            const y1 = POS[a][1] + (down ? BH / 2 : b === 'CONFIRMED' ? 0 : BH / 2);
            const x2 = b === 'CONFIRMED' ? POS[b][0] + 20 : POS[b][0];
            const y2 = POS[b][1] + (b === 'CONFIRMED' ? BH : BH / 2);
            const ang = Math.atan2(y2 - y1, x2 - x1);
            const head = [0.45, -0.45].map((d) => `${x2 - 8 * Math.cos(ang + d)},${y2 - 8 * Math.sin(ang + d)}`).join(' ');
            return (
              <React.Fragment key={a + b}>
                <Line x1={x1} y1={y1} x2={x2} y2={y2} stroke={c.line} strokeWidth={1.5} />
                <Polygon points={`${x2},${y2} ${head}`} fill={c.muted} />
              </React.Fragment>
            );
          })}
          {STATUSES.map((st) => {
            const on = st === s.status;
            const [x, y] = POS[st];
            return (
              <React.Fragment key={st}>
                <Rect x={x} y={y} width={BW} height={BH} rx={5} fill={on ? (s.broken.length ? c.redSoft : c.markSoft) : c.sheet} stroke={on ? c.text : c.line} strokeWidth={on ? 2.5 : 1} />
                <SvgText x={x + BW / 2} y={y + 19} textAnchor="middle" {...text} fontSize={11.5} fontWeight={on ? 'bold' : 'normal'}>
                  {on ? `● ${st}` : st}
                </SvgText>
              </React.Fragment>
            );
          })}
        </Svg>
      </Panel>
      <Caption tone={s.ok ? 'court' : 'red'}>{s.note}</Caption>
      <Txt strong>Sự kiện</Txt>
      <Row>
        {EVENTS.map((e) => (
          <Btn key={e.id} small label={e.label} onPress={() => push(apply(s, e.id, !open))} />
        ))}
      </Row>
      {open && (
        <>
          <Txt strong>Gán thẳng (script, admin tool, code khác)</Txt>
          <Row>
            {STATUSES.map((st) => (
              <Btn key={st} small tone="red" label={`status = ${st}`} a11y={`Gán status ${st}${legalMove(s.status, st) ? '' : ', sai luật'}`} onPress={() => push(setRaw(s, st))} />
            ))}
          </Row>
        </>
      )}
      <Panel tone={s.broken.length ? 'red' : undefined}>
        <Txt v="mono">
          status={s.status} confirmedAt={s.confirmedAt ? 'có' : 'null'} cancelledAt={s.cancelledAt ? 'có' : 'null'}
        </Txt>
        <Txt v="small">{s.broken.length ? `✗ Đã đi sai luật ${s.broken.length} lần: ${s.broken.join(', ')}` : '✓ Chưa có bước sai luật.'}</Txt>
        {bad.map((b) => (
          <Txt key={b} v="small">
            ✗ Dữ liệu mâu thuẫn: {b}
          </Txt>
        ))}
      </Panel>
      <Row>
        <Btn small label="Lùi" onPress={() => setHistory(history.slice(0, -1))} disabled={history.length === 1} />
        <Btn small kind="quiet" label="Đặt lại" onPress={() => setHistory([initial])} />
      </Row>
    </View>
  );
}
