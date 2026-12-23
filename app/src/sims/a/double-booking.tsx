import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Btn, Caption, Chip, Panel, Row, Segmented, Txt } from '../../ui';
import { useTheme, type Tone } from '../../theme';
import type { SimProps } from '../types';
import { NAMES, OP_LABEL, allInterleavings, canStep, doubleBooked, finished, ops, replay, visible, type Lane, type LaneState, type Mode } from './double-booking.logic';

const MODES: { value: Mode; label: string }[] = [
  { value: 'none', label: 'Không khóa' },
  { value: 'lock', label: 'FOR UPDATE' },
  { value: 'constraint', label: 'Ràng buộc loại trừ' },
];

const STATUS: Record<LaneState['status'], [string, Tone]> = {
  ready: ['đang chạy', 'ink'],
  waiting: ['⏳ đang chờ', 'mark'],
  committed: ['✓ đã commit', 'court'],
  refused: ['✗ ErrTaken, rollback', 'muted'],
  error: ['✗ lỗi 23P01, rollback', 'red'],
};

export default function DoubleBooking({ props }: SimProps) {
  const { c } = useTheme();
  const [mode, setMode] = useState<Mode>(props?.lock === true ? 'lock' : 'none');
  const [order, setOrder] = useState<Lane[]>([]);
  const [last, setLast] = useState<Lane[]>([]);
  const [all, setAll] = useState(false);
  const s = replay(mode, order);
  const totals = useMemo(() => MODES.map((m) => ({ ...m, ...allInterleavings(m.value) })), []);
  const doubled = doubleBooked(s);

  const press = (l: Lane) => {
    const next = [...order, l];
    setOrder(next);
    setLast(next);
  };

  return (
    <View style={{ gap: 12 }}>
      <Segmented
        label="Cách bảo vệ"
        value={mode}
        onChange={(m) => {
          setMode(m);
          setOrder([]);
        }}
        options={MODES}
      />
      <Caption tone={doubled ? 'red' : finished(s) ? 'court' : 'mark'}>{s.note}</Caption>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {([0, 1] as Lane[]).map((l) => {
          const lane = s.lanes[l];
          const [label, tone] = STATUS[lane.status];
          return (
            <Panel key={l} style={{ flex: 1, padding: 8, gap: 6 }}>
              <Txt strong>{NAMES[l]}</Txt>
              <Chip label={label} tone={tone} />
              {ops(mode).map((op, i) => {
                const done = i < lane.pc;
                const here = i === lane.pc && (lane.status === 'ready' || lane.status === 'waiting');
                return (
                  <Txt key={op} v="small" tone={done ? 'court' : here ? undefined : 'muted'} strong={here} style={{ fontSize: 12.5, lineHeight: 18 }}>
                    {done ? '✓' : here ? (lane.status === 'waiting' ? '⏳' : '▶') : '·'} {OP_LABEL[op]}
                  </Txt>
                );
              })}
              <Btn small kind="primary" label={lane.status === 'waiting' ? 'Đang chờ' : 'Bước'} a11y={`Chạy một bước của ${NAMES[l]}`} onPress={() => press(l)} disabled={!canStep(s, l)} />
            </Panel>
          );
        })}
      </View>
      <Panel>
        <Txt strong>Bảng booking (sân 3, 19:00)</Txt>
        {s.rows.length === 0 && (
          <Txt v="small" tone="muted">
            (chưa có dòng nào)
          </Txt>
        )}
        {s.rows.map((r) => (
          <View key={r.lane} style={{ borderWidth: 1.5, borderStyle: r.committed ? 'solid' : 'dashed', borderColor: r.committed ? c.court : c.line, borderRadius: 4, padding: 6 }}>
            <Txt v="small">
              {NAMES[r.lane]} · {r.committed ? 'đã commit, ai cũng thấy' : `chưa commit, chỉ ${NAMES[r.lane]} thấy`}
            </Txt>
          </View>
        ))}
        {([0, 1] as Lane[]).map((l) => (
          <Txt key={l} v="small" tone="muted">
            {NAMES[l]} thấy: {visible(s, l).map((r) => `đơn của ${NAMES[r.lane]}`).join(', ') || 'sân trống'}
          </Txt>
        ))}
        <Txt v="small">Khóa dòng sân 3: {s.lock === null ? 'không ai giữ' : `${NAMES[s.lock]} đang giữ`}</Txt>
      </Panel>
      <Row>
        <Chip label={`Đặt trùng lần này: ${doubled ? 1 : 0}`} tone={doubled ? 'red' : 'court'} />
        <Btn small label="Lùi" onPress={() => setOrder(order.slice(0, -1))} disabled={!order.length} />
        <Btn small kind="quiet" label="Đặt lại" onPress={() => setOrder([])} disabled={!order.length} />
        <Btn small label="Thử lại đúng thứ tự vừa rồi" onPress={() => setOrder(last)} disabled={!last.length || order.join() === last.join()} />
      </Row>
      <Btn label="Chạy mọi thứ tự xen kẽ" onPress={() => setAll(true)} disabled={all} />
      {all && (
        <Panel>
          {totals.map((t) => (
            <Row key={t.value}>
              <Txt v="small" strong={t.value === mode} style={{ flexGrow: 1 }}>
                {t.label}: trùng {t.doubled}/{t.total} thứ tự
              </Txt>
              {t.example && <Btn small label="Xem một lần trùng" onPress={() => (setMode(t.value), setOrder(t.example!), setLast(t.example!))} />}
            </Row>
          ))}
          <Txt v="small" tone="muted">
            Đếm thật: thử mọi cách xen kẽ từng bước của hai bên. Bên đang chờ không được chọn. Một lần "không trùng" khi chạy thử không chứng minh code đúng.
          </Txt>
        </Panel>
      )}
    </View>
  );
}
