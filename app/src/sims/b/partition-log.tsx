import React, { useState } from 'react';
import { View } from 'react-native';
import { font, radius, useTheme } from '../../theme';
import { Btn, Caption, Panel, Row, Segmented, Txt } from '../../ui';
import { Controls, Node, Stat, Stats, useRunner, Slider } from './kit';
import { MAX_ATTEMPTS, create, lag, owned, produce, tick, type Config, type State } from './partition-log.logic.ts';

const SHOWN = 6;

export function PartitionLog() {
  const { c } = useTheme();
  const [partitions, setPartitions] = useState(3);
  const [consumers, setConsumers] = useState(2);
  const [keyMode, setKeyMode] = useState<Config['keyMode']>('booking');
  const [poisonMode, setPoisonMode] = useState<Config['poisonMode']>('retry');
  const cfg: Config = { partitions, consumers, keyMode, poisonMode };
  const [s, setS] = useState<State>(() => create(3));
  const runner = useRunner(
    (n) =>
      setS((x) => {
        for (let i = 0; i < n; i++) x = tick(x, cfg);
        return x;
      }),
    { ms: 700, block: 10, done: s.t >= 150 },
  );
  const reset = (p = partitions) => {
    runner.pause();
    setS(create(p));
  };
  const total = s.logs.reduce((a, _, p) => a + lag(s, p), 0);
  const stuck = s.logs.findIndex((l, p) => l[s.offsets[p]]?.poison);

  let text = 'Mỗi nhịp producer ghi 2 sự kiện, mỗi consumer xử lý tối đa 1. Mã B1#2 là sự kiện thứ 2 của booking B1.';
  if (consumers > partitions) text = `Có ${consumers} consumer nhưng chỉ ${partitions} partition: ${consumers - partitions} consumer ngồi không, vì mỗi partition chỉ giao cho một consumer.`;
  if (s.t > 0 || stuck >= 0) {
    if (stuck >= 0 && poisonMode === 'retry') text = `Message độc ở P${stuck} được thử lại tại chỗ mãi. Mọi message phía sau nó bị kẹt và lag tăng.`;
    else if (stuck >= 0) text = `Message độc ở P${stuck}, đã thử ${s.attempts[stuck]}/${MAX_ATTEMPTS} lần. Quá số đó nó sẽ sang DLQ.`;
    else if (s.outOfOrder > 0 && keyMode === 'random') text = `Key ngẫu nhiên đưa sự kiện của một booking vào nhiều partition, nên có ${s.outOfOrder} lần sự kiện cũ được xử lý sau sự kiện mới.`;
    else if (s.dlq.length > 0) text = 'Message độc đã nằm trong DLQ và partition chạy tiếp. Phải có người xem DLQ; xử lý bù sau đó sẽ lệch thứ tự.';
    else if (consumers <= partitions && total > consumers * 3) text = 'Ghi nhanh hơn đọc nên lag tăng. Thêm consumer chỉ giúp khi còn partition chưa có người riêng.';
    else if (consumers <= partitions) text = keyMode === 'booking' ? 'Cùng booking id luôn vào cùng partition, nên thứ tự của từng booking được giữ.' : 'Key ngẫu nhiên: hãy chạy thêm và nhìn bộ đếm sai thứ tự.';
  }

  return (
    <Panel>
      <Slider label="Số partition" min={1} max={6} value={partitions} onChange={(v) => { setPartitions(v); reset(v); }} />
      <Slider label="Số consumer trong group" min={1} max={8} value={consumers} onChange={setConsumers} />
      <Segmented label="Key của message" value={keyMode} onChange={(v) => { setKeyMode(v); reset(); }} options={[{ value: 'booking', label: 'Key = booking id' }, { value: 'random', label: 'Key ngẫu nhiên' }]} />
      <Segmented label="Xử lý message độc" value={poisonMode} onChange={setPoisonMode} options={[{ value: 'retry', label: 'Thử lại tại chỗ' }, { value: 'dlq', label: 'Chuyển DLQ' }]} />
      <Controls runner={runner} onReset={() => reset()} stepLabel="1 nhịp" />
      <Row>
        <Btn small tone="red" label="Gửi một message độc" onPress={() => setS((x) => produce(x, cfg, true))} />
      </Row>
      {s.logs.map((log, p) => (
        <View key={p} style={{ gap: 4 }}>
          <Txt v="small">{`P${p}: consumer C${(p % consumers) + 1}, offset ${s.offsets[p]}, lag ${lag(s, p)}`}</Txt>
          <Row gap={4}>
            {log.slice(s.offsets[p], s.offsets[p] + SHOWN).map((m, i) => (
              <View key={i} style={{ borderWidth: 1.5, borderStyle: m.poison ? 'dashed' : 'solid', borderColor: m.poison ? c.red : c.line, backgroundColor: m.poison ? c.redSoft : c.sunken, borderRadius: radius.sheet, paddingHorizontal: 6 }}>
                <Txt v="small" style={{ fontFamily: font.mono }}>{m.poison ? `độc ${m.key}#${m.seq}` : `${m.key}#${m.seq}`}</Txt>
              </View>
            ))}
            {lag(s, p) > SHOWN ? <Txt v="small" tone="muted">{`+${lag(s, p) - SHOWN}`}</Txt> : null}
            {lag(s, p) === 0 ? <Txt v="small" tone="muted">đã đọc hết</Txt> : null}
          </Row>
        </View>
      ))}
      <Stats>
        {Array.from({ length: consumers }, (_, i) => {
          const mine = owned(partitions, consumers, i);
          return <Node key={i} title={`C${i + 1}`} status={mine.length ? mine.map((p) => `P${p}`).join(', ') : 'ngồi không'} tone={mine.length ? 'court' : 'mark'} />;
        })}
      </Stats>
      <Stats>
        <Stat label="Tổng lag" value={String(total)} />
        <Stat label="Sai thứ tự" value={String(s.outOfOrder)} tone={s.outOfOrder ? 'red' : undefined} />
        <Stat label="Trong DLQ" value={String(s.dlq.length)} />
      </Stats>
      <Caption>{text}</Caption>
    </Panel>
  );
}
