import React, { useState } from 'react';
import { Caption, Panel, Segmented, Toggle, Txt } from '../../ui';
import { Controls, Stat, Stats, Timeline, useCursor } from './kit';
import { START, run, vnd, type Failure, type Scenario } from './idempotency-key.logic.ts';

export function IdempotencyKey() {
  const [scenario, setScenario] = useState<Scenario>('retry');
  const [failure, setFailure] = useState<Failure>('response-lost');
  const [useKey, setUseKey] = useState(false);
  const [fingerprint, setFingerprint] = useState(true);
  const result = run({ scenario, failure, useKey, fingerprint });
  const { at, runner, reset } = useCursor(result.events.length, [scenario, failure, useKey, fingerprint].join(), 900);
  const shown = result.events.slice(0, at);
  const last = shown[at - 1];
  const done = at === result.events.length;

  let text = 'Chọn chỗ hỏng và có gửi key hay không, đoán số lần trừ tiền, rồi bấm "Bước".';
  if (last) text = `${last.who}: ${last.text}`;
  if (done) {
    if (result.charges > 1 && result.charges * 200_000 > result.wanted) text = 'Khách bị trừ tiền hai lần cho một ý định: server không có cách nào biết hai request là một.';
    else if (scenario === 'diff-body' && useKey && !fingerprint) text = 'Không so fingerprint nên API trả kết quả của request khác. Client tin vào một thanh toán chưa hề xảy ra.';
    else if (scenario === 'diff-body' && useKey) text = 'Cùng key mà khác body là lỗi của client. API từ chối bằng 422 thay vì đoán.';
    else if (scenario === 'diff-body') text = 'Hai body khác nhau, không có key: đây là hai thanh toán thật, trừ hai lần là đúng.';
    else if (useKey) text = 'Đúng một lần trừ tiền: key cho API và cổng thanh toán nhận ra đây là cùng một ý định.';
    else text = 'Lần này chỉ trừ một lần, vì chỗ hỏng nằm trước khi có tiền nào đi. Client không thể biết điều đó trước.';
  }

  return (
    <Panel>
      <Segmented label="Tình huống" value={scenario} onChange={setScenario} options={[{ value: 'retry', label: 'Gửi lại' }, { value: 'concurrent', label: 'Hai request cùng lúc' }, { value: 'diff-body', label: 'Cùng key, khác body' }]} />
      {scenario === 'retry' ? (
        <>
          <Txt v="small" tone="muted">Hỏng ở đâu?</Txt>
          <Segmented label="Chỗ hỏng" value={failure} onChange={setFailure} options={[{ value: 'none', label: 'Không hỏng' }, { value: 'before-charge', label: 'Trước khi trừ tiền' }, { value: 'after-charge', label: 'Sau trừ tiền, trước khi trả lời' }, { value: 'response-lost', label: 'Mất response' }]} />
        </>
      ) : null}
      <Toggle label="Client gửi Idempotency-Key" value={useKey} onChange={setUseKey} />
      {scenario === 'diff-body' && useKey ? <Toggle label="API so fingerprint của body" value={fingerprint} onChange={setFingerprint} /> : null}
      <Stats>
        <Stat label="Số dư khách (ví dụ)" value={vnd(last?.balance ?? START)} />
        <Stat label="Số lần trừ tiền" value={String(last?.charges ?? 0)} tone={(last?.charges ?? 0) > 1 ? 'red' : undefined} />
      </Stats>
      <Controls runner={runner} onReset={reset} />
      <Timeline items={shown} empty="Chưa có request nào." />
      <Caption>{text}</Caption>
    </Panel>
  );
}
