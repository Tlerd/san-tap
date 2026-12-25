import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { radius, space, useTheme } from '../../theme';
import { Caption, Panel, Row, Segmented, Txt } from '../../ui';
import { Controls, useCursor } from '../b/kit';
import { SCENARIOS, run, verdict, type Level } from './isolation-levels.logic.ts';

const ROWS: Record<string, string> = { slots: 'match.slots', lan: 'staff lan on_duty', minh: 'staff minh on_duty', court1: 'court 1 price', court2: 'court 2 price' };

export function IsolationLevels() {
  const { c } = useTheme();
  const [id, setId] = useState(SCENARIOS[0].id);
  const [level, setLevel] = useState<Level>('rc');
  const scenario = SCENARIOS.find((x) => x.id === id)!;
  const outcome = useMemo(() => run(scenario, level), [scenario, level]);
  const { at, runner, reset } = useCursor(outcome.frames.length, `${id}-${level}`, 1400);
  const frame = at ? outcome.frames[at - 1] : null;
  const data = frame?.data ?? scenario.rows;
  const done = at >= outcome.frames.length;
  const end = verdict(scenario, outcome);
  const entries = frame?.log ?? [];

  return (
    <Panel>
      <Segmented label="Tình huống" value={id} onChange={setId} options={SCENARIOS.map((x) => ({ value: x.id, label: x.label }))} />
      <Segmented label="Mức cô lập" value={level} onChange={setLevel} options={[{ value: 'rc', label: 'Read Committed' }, { value: 'rr', label: 'Repeatable Read' }, { value: 'ser', label: 'Serializable' }]} />
      <Txt v="small">{scenario.about}</Txt>
      <Controls runner={runner} onReset={reset} />
      <View style={{ backgroundColor: c.sunken, borderRadius: radius.control, padding: space.sm }}>
        <Txt v="small" strong>Đã commit trong database</Txt>
        {Object.entries(data).map(([k, v]) => (
          <Txt key={k} v="mono">{`${ROWS[k]} = ${v}`}</Txt>
        ))}
      </View>
      <View style={{ gap: 6 }}>
        <Row wrap={false}>
          <Txt v="small" strong style={{ flex: 1 }}>Transaction A</Txt>
          <Txt v="small" strong style={{ flex: 1, textAlign: 'right' }}>Transaction B</Txt>
        </Row>
        {entries.length === 0 ? <Txt v="small" tone="muted">Chưa có câu lệnh nào. BEGIN đã chạy ở cả hai.</Txt> : null}
        {entries.map((e, i) => (
          <View key={i} style={{ alignSelf: e.tx === 'A' ? 'flex-start' : 'flex-end', width: '86%', borderWidth: i === entries.length - 1 ? 2.5 : 1, borderColor: e.bad ? c.red : c.line, borderRadius: radius.control, padding: space.sm }}>
            <Txt v="small" strong>{`${i + 1}. ${e.tx}`}</Txt>
            <Txt v="mono" style={{ fontSize: 12 }}>{e.sql}</Txt>
            <Txt v="small" tone={e.bad ? 'red' : 'muted'}>{`${e.bad ? '✗ ' : '→ '}${e.result}`}</Txt>
          </View>
        ))}
      </View>
      <Caption tone={done ? (end.bad ? 'red' : 'court') : 'mark'}>
        {!frame ? 'Bấm Bước để chạy xen kẽ hai transaction.' : done ? `${end.bad ? '✗' : '✓'} ${end.text}` : frame.text}
      </Caption>
      <Txt v="small" tone="muted">
        Theo hành vi PostgreSQL, rút gọn: chỉ có đọc theo snapshot và row lock. Serializable thật (SSI) theo dõi phụ thuộc đọc ghi, có thể báo lỗi sớm hơn COMMIT. Deadlock được phát hiện sau deadlock_timeout và bên nào bị hủy là không chắc.
      </Txt>
    </Panel>
  );
}
