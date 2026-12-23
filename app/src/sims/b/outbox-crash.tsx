import React, { useState } from 'react';
import { Caption, Panel, Segmented, Toggle, Txt } from '../../ui';
import { Controls, Node, Stats, Timeline, useCursor } from './kit';
import { CRASHES, run, type Crash, type Outcome, type Strategy } from './outbox-crash.logic.ts';

const CRASH_LABEL: Record<Crash, string> = {
  none: 'Không sập',
  before: 'Trước bước đầu',
  between: 'Giữa hai bước',
  'after-publish': 'Sau publish, trước đánh dấu',
  'ack-lost': 'Mất ack của consumer',
};
const OUTCOME: Record<Outcome, string> = { correct: 'Đúng', lost: 'Mất thông báo (lost)', phantom: 'Thông báo ma (phantom)', duplicate: 'Gửi trùng (duplicate)' };

export function OutboxCrash() {
  const [strategy, setStrategy] = useState<Strategy>('db-first');
  const [chosen, setCrash] = useState<Crash>('between');
  const [dedupe, setDedupe] = useState(false);
  const crash = CRASHES[strategy].includes(chosen) ? chosen : 'none';
  const result = run({ strategy, crash, dedupe });
  const { at, runner, reset } = useCursor(result.steps.length, [strategy, crash, dedupe].join(), 900);
  const shown = result.steps.slice(0, at);
  const last = shown[at - 1];
  const done = at === result.steps.length;

  let text = 'Chọn cách ghi và điểm sập, đoán kết quả, rồi bấm "Bước".';
  if (last) text = last.text;
  if (done)
    text = {
      correct: result.booking ? 'Kết quả đúng: có booking và khách nhận đúng một thông báo.' : 'Kết quả nhất quán: không có booking và không có thông báo. Client có thể thử lại.',
      lost: 'Booking đã lưu nhưng không còn gì nhớ rằng phải gửi: thông báo mất hẳn.',
      phantom: 'Khách nhận "đặt sân thành công" cho một booking không tồn tại, vì message đi trước COMMIT.',
      duplicate: 'Khách nhận hai thông báo: giao "ít nhất một lần" cho phép giao lại, và consumer không nhớ message đã xử lý.',
    }[result.outcome];

  return (
    <Panel>
      <Segmented label="Cách ghi và gửi" value={strategy} onChange={setStrategy} options={[{ value: 'db-first', label: 'Ghi DB rồi gửi' }, { value: 'send-first', label: 'Gửi rồi ghi DB' }, { value: 'outbox', label: 'Outbox + relay' }]} />
      <Txt v="small" tone="muted">Sập ở đâu?</Txt>
      <Segmented label="Điểm sập" value={crash} onChange={setCrash} options={CRASHES[strategy].map((v) => ({ value: v, label: CRASH_LABEL[v] }))} />
      <Toggle label="Consumer có inbox để bỏ message trùng" value={dedupe} onChange={setDedupe} />
      <Stats>
        <Node title="Booking trong DB" status={last?.booking ? 'đã lưu' : 'không có'} tone={last?.booking ? 'court' : 'muted'} />
        <Node title="Thông báo khách nhận" status={`${last?.sent ?? 0} tin`} tone={(last?.sent ?? 0) > 1 ? 'red' : last?.sent ? 'court' : 'muted'} />
        <Node title="Kết quả" status={done ? OUTCOME[result.outcome] : 'chưa xong'} tone={!done ? 'muted' : result.outcome === 'correct' ? 'court' : 'red'} />
      </Stats>
      <Controls runner={runner} onReset={reset} />
      <Timeline items={shown.map((s, i) => ({ who: `Bước ${i + 1}`, text: s.text, bad: s.bad }))} empty="Chưa chạy bước nào." />
      <Caption>{text}</Caption>
    </Panel>
  );
}
