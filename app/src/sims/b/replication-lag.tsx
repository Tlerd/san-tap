import React, { useState } from 'react';
import { Btn, Caption, Panel, Row, Segmented, Txt } from '../../ui';
import { Controls, Node, Stats, useRunner, Slider } from './kit';
import { ackedLsn, appliedLsn, create, killPrimary, primaryLsn, read, wait, write, type Policy, type State, type Sync } from './replication-lag.logic.ts';

export function ReplicationLag() {
  const [lag1, setLag1] = useState(500);
  const [lag2, setLag2] = useState(3000);
  const [policy, setPolicy] = useState<Policy>('any');
  const [sticky, setSticky] = useState<'1' | '2'>('1');
  const [sync, setSync] = useState<Sync>('async');
  const [s, setS] = useState<State>(() => create());
  const [did, setDid] = useState<'start' | 'write' | 'read' | 'wait' | 'kill'>('start');
  const runner = useRunner(
    (n) => {
      setS((x) => wait(x, 250 * n));
      setDid('wait');
    },
    { ms: 250, block: 8, done: !!s.dead || s.now >= 60_000 },
  );
  const act = (kind: 'write' | 'read' | 'kill', f: (x: State) => State) => {
    setS(f);
    setDid(kind);
  };
  const head = primaryLsn(s);
  const acked = ackedLsn(s);
  const r = s.read;

  let text = 'Bấm "Ghi" rồi "Đọc" ngay. Số phiên bản v1, v2 cho biết mỗi node đang ở đâu.';
  if (did === 'kill' && s.dead)
    text = s.dead.lost
      ? `Primary chết, replica ${s.dead.promoted} lên thay ở v${s.dead.kept}. ${s.dead.lost} lần ghi đã báo "xong" cho khách bị mất: async chấp nhận rủi ro này.`
      : `Primary chết, replica ${s.dead.promoted} lên thay ở v${s.dead.kept}. Không lần ghi nào đã báo "xong" bị mất` + (s.dead.unacked ? `; ${s.dead.unacked} lần ghi chưa được báo xong thì client phải kiểm tra lại.` : '.');
  else if (did === 'write')
    text = acked < head ? `Ghi v${head} vào primary. Sync commit: client chưa nhận "xong" cho tới khi replica 1 áp dụng (${lag1}ms).` : `Ghi v${head} vào primary và báo "xong" ngay. Replica còn đang trên đường nhận.`;
  else if (did === 'read' && r)
    text =
      `Đọc từ ${r.from} được v${r.value}${r.waited ? ` sau khi chờ ${r.waited}ms` : ''}.` +
      (r.backwards ? ' Lùi thời gian: lần trước bạn thấy bản mới hơn.' : r.stale ? ' Dữ liệu cũ: bạn không thấy điều mình vừa ghi.' : policy.startsWith('ryw') ? ' Client nhớ LSN mình đã ghi nên không đọc bản cũ hơn.' : ' Đủ mới.');
  else if (did === 'wait') text = `Sau ${(s.now / 1000).toFixed(2)}s: replica 1 ở v${appliedLsn(s, 1)}, replica 2 ở v${appliedLsn(s, 2)}, primary ở v${head}.`;

  return (
    <Panel>
      <Slider label="Lag replica 1 (ví dụ)" min={0} max={5000} step={250} value={lag1} onChange={setLag1} format={(v) => `${v}ms`} />
      <Slider label="Lag replica 2 (ví dụ)" min={0} max={5000} step={250} value={lag2} onChange={setLag2} format={(v) => `${v}ms`} />
      <Segmented label="Kiểu commit" value={sync} onChange={setSync} options={[{ value: 'async', label: 'Async' }, { value: 'sync', label: 'Sync với replica 1' }]} />
      <Txt v="small" tone="muted">Đọc từ đâu?</Txt>
      <Segmented label="Chính sách đọc" value={policy} onChange={setPolicy} options={[{ value: 'primary', label: 'Primary' }, { value: 'any', label: 'Replica bất kỳ' }, { value: 'ryw-wait', label: 'Read-your-writes: chờ LSN' }, { value: 'ryw-primary', label: 'Read-your-writes: về primary' }, { value: 'sticky', label: 'Dính một replica' }]} />
      {policy === 'sticky' ? <Segmented label="Replica được gắn" value={sticky} onChange={setSticky} options={[{ value: '1', label: 'Replica 1' }, { value: '2', label: 'Replica 2' }]} /> : null}
      <Stats>
        <Node title="Primary" status={s.dead ? 'đã chết' : `v${head}, đã báo xong v${acked}`} tone={s.dead ? 'red' : 'ink'} />
        {([1, 2] as const).map((i) => (
          <Node
            key={i}
            title={`Replica ${i}${s.dead?.promoted === i ? ' (primary mới)' : ''}`}
            status={`v${appliedLsn(s, i)}${appliedLsn(s, i) < head ? `, chậm ${head - appliedLsn(s, i)} bản` : ', kịp'}`}
            tone={appliedLsn(s, i) < head ? 'mark' : 'court'}
          />
        ))}
      </Stats>
      <Row>
        <Btn small label="Ghi" disabled={!!s.dead} onPress={() => act('write', (x) => write(x, [lag1, lag2], sync))} />
        <Btn small label="Đọc" disabled={!!s.dead} onPress={() => act('read', (x) => read(x, policy, Number(sticky) as 1 | 2))} />
        <Btn small tone="red" label="Primary chết" disabled={!!s.dead} onPress={() => { runner.pause(); act('kill', killPrimary); }} />
      </Row>
      <Controls runner={runner} stepLabel="Chờ 250ms" onReset={() => { setS(create()); setDid('start'); }} />
      <Caption>{text}</Caption>
    </Panel>
  );
}
