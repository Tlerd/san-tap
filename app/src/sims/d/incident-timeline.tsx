import React, { useState } from 'react';
import { Btn, Caption, Panel, Row, Segmented, Txt } from '../../ui';
import { Chart, Slider, Stat, Stats } from '../b/kit';
import { ACTIONS, CAUSE, START, falseAlarms, run, type Action, type Scenario } from './incident-timeline.logic.ts';

export function IncidentTimeline() {
  const [scenario, setScenario] = useState<Scenario>('deploy');
  const [threshold, setThreshold] = useState(10);
  const [actions, setActions] = useState<Action[]>([]);
  const r = run(scenario, threshold, actions);
  const now = r.values.length - 1;
  const over = r.recover !== null || now >= 60;
  const last = actions[actions.length - 1];
  const since = (m: number | null) => (m === null ? 'chưa' : `${m - START} phút`);

  let text = `Phút ${r.detect}: cảnh báo kêu, tỉ lệ lỗi đã vượt ${threshold}%. Sự cố bắt đầu từ phút ${START}. Bạn làm gì trước?`;
  if (r.recover !== null) text = `Đã hồi phục. Phát hiện mất ${since(r.detect)}, chặn đà mất ${since(r.mitigate)}, hồi phục mất ${since(r.recover)}.${r.informed === null ? ' Người dùng chưa được báo gì.' : ''}`;
  else if (last === 'logs') text = CAUSE[scenario];
  else if (last === 'restart') text = 'Restart làm số đẹp lên vài phút rồi xấu lại: nguyên nhân vẫn còn nguyên.';
  else if (last === 'inform') text = 'Người dùng biết chuyện và đỡ gọi hỏi, nhưng lỗi chưa giảm.';
  else if (last === 'rollback') text = 'Rollback xong mà lỗi vẫn còn: nguyên nhân không nằm ở bản mới.';
  else if (last === 'block') text = 'Khóa key của đối tác mà không đúng nguyên nhân: thanh toán thật bị chặn thêm, lỗi tăng.';
  else if (last === 'wait') text = 'Đợi thì thiệt hại cộng dồn từng phút.';

  return (
    <Panel>
      <Segmented label="Kịch bản" value={scenario} onChange={(v) => { setScenario(v); setActions([]); }} options={[{ value: 'deploy', label: 'Sự cố 1' }, { value: 'key', label: 'Sự cố 2' }]} />
      <Slider label="Ngưỡng cảnh báo" min={3} max={30} value={threshold} onChange={(v) => { setThreshold(v); setActions([]); }} format={(v) => `${v}% lỗi`} />
      <Stats>
        <Stat label="Báo động giả trong một ngày thường" value={String(falseAlarms(threshold))} tone={falseAlarms(threshold) ? 'red' : 'court'} />
        <Stat label="Phát hiện sau" value={since(r.detect)} />
      </Stats>
      <Chart series={[{ label: 'Tỉ lệ lỗi', values: r.values, tone: 'red' }]} length={Math.max(30, r.values.length)} limit={{ value: threshold, label: 'ngưỡng' }} unit="%" xLabel={`phút ${now}`} yMax={55} />
      <Row>
        {(Object.keys(ACTIONS) as Action[]).map((a) => (
          <Btn key={a} small kind={a === 'wait' ? 'quiet' : 'outline'} disabled={over && !(a === 'inform' && r.recover !== null && r.informed === null)} label={`${ACTIONS[a].label}${a === 'wait' ? '' : ` (${ACTIONS[a].minutes}′)`}`} onPress={() => setActions([...actions, a])} />
        ))}
        <Btn small kind="quiet" label="Làm lại" onPress={() => setActions([])} />
      </Row>
      <Stats>
        <Stat label="Chặn đà sau" value={since(r.mitigate)} />
        <Stat label="Hồi phục sau" value={since(r.recover)} />
        <Stat label="Thiệt hại (lượt lỗi, ví dụ)" value={String(r.damage)} tone={r.damage ? 'red' : 'court'} />
        <Stat label="Đã báo người dùng" value={r.informed === null ? 'chưa' : `phút ${r.informed}`} />
      </Stats>
      <Caption tone={r.recover !== null ? 'court' : 'mark'}>{over && r.recover === null ? 'Đã 60 phút mà chưa hồi phục. Bấm Làm lại và xem log trước.' : text}</Caption>
      <Txt v="small" tone="muted">Ví dụ rút gọn: một nguyên nhân mỗi sự cố, mỗi thao tác tốn thời gian cố định, thời gian tính từ lúc sự cố bắt đầu ở phút 10. Mỗi 1% lỗi vượt mức thường trong một phút tính là một lượt lỗi.</Txt>
    </Panel>
  );
}
