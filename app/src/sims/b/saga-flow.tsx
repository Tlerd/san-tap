import React, { useState } from 'react';
import { Caption, Panel, Segmented, Txt } from '../../ui';
import { Controls, Node, Stats, Timeline, useCursor } from './kit';
import { FLAKY_TIMES, STEPS, run, type StepState, type Style } from './saga-flow.logic.ts';

const TONE: Record<StepState, 'muted' | 'court' | 'red' | 'mark' | 'ink'> = { chờ: 'muted', xong: 'court', lỗi: 'red', 'đang bù': 'mark', 'bù lỗi': 'red', 'đã bù': 'ink' };
type Pick = 'none' | '0' | '1' | '2' | '3';
const num = (v: Pick) => (v === 'none' ? null : Number(v));

export function SagaFlow() {
  const [style, setStyle] = useState<Style>('orchestration');
  const [fail, setFail] = useState<Pick>('2');
  const [flaky, setFlaky] = useState<Pick>('none');
  const events = run({ style, failAt: num(fail), flakyComp: num(flaky) });
  const { at, runner, reset } = useCursor(events.length, [style, fail, flaky].join(), 900);
  const shown = events.slice(0, at);
  const last = shown[at - 1];
  const states = last?.states ?? STEPS.map(() => 'chờ' as const);
  const orch = style === 'orchestration';

  let text = orch ? 'Một orchestrator giữ toàn bộ quy trình và ra lệnh từng bước. Bấm "Bước".' : 'Không ai chỉ huy: mỗi service nghe sự kiện của service trước rồi tự làm. Bấm "Bước".';
  if (last) text = last.text;
  if (at === events.length)
    text =
      num(fail) === null
        ? 'Mọi bước xong nên không cần bù. Mỗi bước đã commit riêng, không có một transaction chung.'
        : `Lệnh bù chạy ngược thứ tự. Bù là một việc mới, không phải rollback: khách có thể đã thấy trạng thái giữa chừng. ${orch ? 'Muốn biết saga đang ở đâu, hỏi orchestrator.' : 'Muốn biết saga đang ở đâu, phải ghép sự kiện từ nhiều service.'}`;

  return (
    <Panel>
      <Segmented label="Cách điều phối" value={style} onChange={setStyle} options={[{ value: 'orchestration', label: 'Orchestration' }, { value: 'choreography', label: 'Choreography' }]} />
      <Txt v="small" tone="muted">Bước nào thất bại?</Txt>
      <Segmented<Pick> label="Bước thất bại" value={fail} onChange={setFail} options={[{ value: 'none', label: 'Không' }, ...STEPS.map((s, i) => ({ value: String(i) as Pick, label: s.name }))]} />
      <Txt v="small" tone="muted">{`Lệnh bù nào lỗi ${FLAKY_TIMES} lần rồi mới được?`}</Txt>
      <Segmented<Pick> label="Lệnh bù bị lỗi" value={flaky} onChange={setFlaky} options={[{ value: 'none', label: 'Không' }, ...STEPS.slice(0, 3).map((s, i) => ({ value: String(i) as Pick, label: s.comp }))]} />
      {orch ? <Node title="Orchestrator" status={last ? 'đang giữ trạng thái saga' : 'chờ'} tone="ink" /> : <Node title="Message broker" status="chuyển sự kiện giữa các service" />}
      <Stats>
        {STEPS.map((s, i) => (
          <Node key={s.name} title={`${i + 1}. ${s.name}`} status={states[i]} tone={TONE[states[i]]}>
            <Txt v="small" tone="muted">{`${s.service}. Bù: ${i === 3 ? 'không cần, là bước cuối' : s.comp}`}</Txt>
          </Node>
        ))}
      </Stats>
      <Controls runner={runner} onReset={reset} />
      <Timeline items={shown.slice(-6).map((e) => ({ who: orch ? 'Lệnh và trả lời' : 'Sự kiện', text: e.text, bad: e.bad }))} empty="Chưa bắt đầu." />
      <Caption>{text}</Caption>
    </Panel>
  );
}
