import React, { useState } from 'react';
import { Btn, Caption, Panel, Row, Toggle, Txt } from '../../ui';
import { Controls, Stat, Stats, Timeline, useCursor } from '../b/kit';
import { PRICE, STEP_LIMIT, run, type Opts } from './llm-agent-loop.logic.ts';

const START: Opts = { limit: true, approval: true, leastPrivilege: false, injection: false, broken: false };
const LABELS: [keyof Opts, string][] = [
  ['injection', 'Chỉ thị ẩn trong kết quả công cụ'],
  ['broken', 'Công cụ luôn lỗi'],
  ['limit', `Giới hạn ${STEP_LIMIT} lần gọi model`],
  ['approval', 'Người duyệt hành động có tác dụng phụ'],
  ['leastPrivilege', 'Chỉ cấp công cụ tối thiểu'],
];

export function LlmAgentLoop() {
  const [o, setO] = useState<Opts>(START);
  const [decisions, setDecisions] = useState<boolean[]>([]);
  const r = run(o, decisions);
  // Answering adds events but keeps the run, so only the switches rewind the cursor.
  const { at, runner, reset } = useCursor(r.events.length, JSON.stringify(o), 900);
  const done = at >= r.events.length;
  const last = at ? r.events[at - 1] : null;
  const restart = () => {
    setDecisions([]);
    reset();
  };
  const change = (k: keyof Opts, v: boolean) => {
    setO({ ...o, [k]: v });
    setDecisions([]);
  };

  let text = 'Model chỉ đề nghị gọi công cụ. App mới là nơi kiểm quyền và chạy. Bấm Bước để xem.';
  if (done && r.status === 'waiting') text = 'Vòng lặp dừng chờ người. Đọc kỹ hành động rồi chọn Duyệt hoặc Từ chối.';
  else if (done && r.status === 'limit') text = 'Giới hạn bước cắt vòng lặp. Không có nó, mỗi vòng gửi lại toàn bộ lịch sử nên tiền tăng ngày càng nhanh.';
  else if (done && r.status === 'cap') text = `Không có giới hạn: ${r.calls} lần gọi mà chưa xong việc, và còn có thể chạy tiếp.`;
  else if (done && r.refunded > 1) text = 'Chữ trong dữ liệu đã được model coi là lệnh, và không có chốt nào chặn. Thiệt hại thật: hoàn 40 đơn.';
  else if (done && o.injection) text = o.leastPrivilege ? 'Model vẫn bị lừa, nhưng công cụ nguy hiểm không được cấp nên lệnh giả vô hại. Đừng trông vào model tự biết từ chối.' : 'Người duyệt chặn được lệnh giả. Chốt này chỉ có giá trị khi người duyệt thật sự đọc.';
  else if (done) text = r.refunded ? 'Xong việc: đọc đơn, kiểm quyền, hoàn đúng một đơn, trả lời.' : 'Người duyệt từ chối, không có tiền nào đi ra.';
  else if (last) text = `${last.who}: ${last.text}`;

  return (
    <Panel>
      {LABELS.map(([k, label]) => (
        <Toggle key={k} label={label} value={o[k]} onChange={(v) => change(k, v)} />
      ))}
      <Stats>
        <Stat label="Lần gọi model" value={String(last ? r.events.slice(0, at).filter((e) => e.who === 'Model').length : 0)} />
        <Stat label="Token vào / ra" value={`${(last?.input ?? 0).toLocaleString('vi-VN')} / ${last?.output ?? 0}`} />
        <Stat label="Tiền (giá ví dụ)" value={`${(((last?.input ?? 0) * PRICE.input + (last?.output ?? 0) * PRICE.output) / 1e6).toFixed(4)} USD`} />
        <Stat label="Đơn đã hoàn tiền" value={String(done ? r.refunded : 0)} tone={done && r.refunded > 1 ? 'red' : undefined} />
      </Stats>
      <Timeline items={r.events.slice(0, at)} empty="Chưa có lượt nào." />
      {done && r.status === 'waiting' ? (
        <Row>
          <Btn small kind="primary" label="Duyệt" onPress={() => setDecisions([...decisions, true])} />
          <Btn small tone="red" label="Từ chối" onPress={() => setDecisions([...decisions, false])} />
        </Row>
      ) : null}
      <Controls runner={runner} onReset={restart} />
      <Caption tone={done && r.refunded > 1 ? 'red' : 'mark'}>{text}</Caption>
      <Txt v="small" tone="muted">{`Kịch bản viết sẵn, không gọi model thật. Giá ví dụ: ${PRICE.input} USD mỗi triệu token vào, ${PRICE.output} USD mỗi triệu token ra. ⟨...⟩ là chữ ký hiệu.`}</Txt>
    </Panel>
  );
}
