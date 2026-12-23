import React, { useMemo, useState } from 'react';
import { Caption, Panel, Segmented, Toggle, Txt } from '../../ui';
import { Chart, Controls, Stat, Stats, useCursor, Slider } from './kit';
import { CLIENTS, HORIZON_S, OUTAGE, recoverySeconds, simulate, type Policy } from './retry-storm.logic.ts';

const POLICIES: { value: Policy; label: string }[] = [
  { value: 'none', label: 'Không retry' },
  { value: 'immediate', label: 'Ngay lập tức' },
  { value: 'fixed', label: 'Chờ 1s' },
  { value: 'exp', label: 'Lũy thừa' },
  { value: 'jitter', label: 'Lũy thừa + jitter' },
];

export function RetryStorm() {
  const [policy, setPolicy] = useState<Policy>('immediate');
  const [max, setMax] = useState<'3' | '5' | '10' | '1000'>('10');
  const [budget, setBudget] = useState(false);
  const [capacity, setCapacity] = useState(80);
  const run = useMemo(() => simulate({ policy, maxAttempts: Number(max), budget, capacity }), [policy, max, budget, capacity]);
  const { at, runner, reset } = useCursor(HORIZON_S, [policy, max, budget, capacity].join(), 250);
  const shown = run.slice(0, at);
  const now = shown[at - 1];
  const recovery = recoverySeconds(run, capacity);
  const peak = Math.max(0, ...shown.map((s) => s.total));

  let text = `Bấm "Chạy". ${CLIENTS} client gọi một server, server chết từ giây ${OUTAGE.from} tới giây ${OUTAGE.to}.`;
  if (now && at <= OUTAGE.from) text = 'Server khỏe: tải dưới công suất nên mọi request đều được trả lời.';
  else if (now && at <= OUTAGE.to)
    text = policy === 'none' ? 'Server đang chết. Client bỏ cuộc ngay nên tải không tăng.' : 'Server đang chết. Mỗi lỗi sinh thêm request, nên tải dồn lại trong khi không ai được phục vụ.';
  else if (now && now.total > capacity) text = 'Server đã sống lại nhưng tải vẫn vượt công suất. Nó mất công cho request bị bỏ, nên chính retry giữ nó chìm.';
  else if (now && at >= HORIZON_S)
    text = recovery === null ? 'Hết 60 giây mà hệ thống chưa hồi phục: đây là retry storm tự nuôi mình.' : `Hồi phục ${recovery} giây sau khi sự cố hết, đỉnh ${peak} request/s. Đổi chính sách rồi so hai con số này.`;
  else if (now) text = 'Tải đã về dưới công suất nên request thành công trở lại.';

  return (
    <Panel>
      <Segmented label="Chính sách retry" value={policy} options={POLICIES} onChange={setPolicy} />
      <Txt v="small" tone="muted">Số lần thử tối đa cho một thao tác</Txt>
      <Segmented label="Số lần thử tối đa" value={max} onChange={setMax} options={[{ value: '3', label: '3' }, { value: '5', label: '5' }, { value: '10', label: '10' }, { value: '1000', label: 'Không giới hạn' }]} />
      <Toggle label="Retry budget: retry tối đa 10% số request mới" value={budget} onChange={setBudget} />
      <Slider label="Công suất server (ví dụ)" min={60} max={150} step={10} value={capacity} onChange={setCapacity} format={(v) => `${v} req/s`} />
      <Chart
        length={HORIZON_S}
        unit="req/s"
        xLabel="giây 0 tới 60"
        limit={{ value: capacity, label: 'công suất' }}
        yMax={Math.max(capacity * 1.5, ...run.map((s) => s.total)) * 1.05}
        mark={{ from: OUTAGE.from, to: OUTAGE.to, label: 'sự cố' }}
        series={[
          { label: 'request gửi tới', tone: 'ink', values: shown.map((s) => s.total) },
          { label: 'thành công', tone: 'court', dash: '3 3', values: shown.map((s) => s.ok) },
        ]}
      />
      <Stats>
        <Stat label={`Giây ${at}: request/s`} value={String(now?.total ?? 0)} />
        <Stat label="Đỉnh tải" value={`${peak}/s`} />
        <Stat label="Hồi phục sau sự cố" value={at < HORIZON_S ? 'đang đo' : recovery === null ? 'không' : `${recovery}s`} />
      </Stats>
      <Controls runner={runner} onReset={reset} stepLabel="+1 giây" />
      <Caption>{text}</Caption>
    </Panel>
  );
}
