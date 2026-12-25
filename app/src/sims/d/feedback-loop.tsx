import React, { useState } from 'react';
import { Caption, Panel, Segmented, Toggle, Txt } from '../../ui';
import { Chart, Controls, Slider, Stat, Stats, useCursor } from '../b/kit';
import type { SimProps } from '../types';
import { CAPACITY, LOAD, NEED, SPIKE, TICKS, autoscale, retries } from './feedback-loop.logic.ts';

function Retries() {
  const [attempts, setAttempts] = useState(3);
  const [delay, setDelay] = useState(1);
  const [budget, setBudget] = useState(false);
  const [shed, setShed] = useState(false);
  const r = retries({ attempts, delay, budget, shed });
  const { at, runner, reset } = useCursor(TICKS, `${attempts}-${delay}-${budget}-${shed}`, 150);
  const offered = at ? r.offered[at - 1] : LOAD;
  const served = at ? r.served[at - 1] : LOAD;
  let text = `Bình thường ${LOAD} request/s, server làm được ${CAPACITY}. Từ giây ${SPIKE.from} tới ${SPIKE.to} tải vọt lên ${SPIKE.load}. Đoán xem sau đó ra sao rồi bấm Chạy.`;
  if (at > 0 && at <= SPIKE.from) text = 'Còn dư sức: mọi request đều xong, không có retry.';
  else if (at > SPIKE.from && at <= SPIKE.to) text = 'Đang vọt tải. Request lỗi quay lại thành retry, cộng thêm vào tải mới.';
  else if (at > SPIKE.to)
    text =
      served >= LOAD - 1
        ? 'Đợt vọt đã qua và hệ thống tự hồi: lượng retry quay lại đủ nhỏ nên vòng lặp tắt dần.'
        : offered > CAPACITY
          ? `Đợt vọt đã hết mà tải vẫn là ${offered}/s, gần như toàn retry. Lỗi sinh retry, retry sinh lỗi: trạng thái kẹt (metastable).`
          : 'Đang hồi: retry ít dần.';
  return (
    <>
      <Slider label="Số lần retry tối đa" min={0} max={5} value={attempts} onChange={setAttempts} />
      <Slider label="Chờ trước khi retry" min={1} max={8} value={delay} onChange={setDelay} format={(v) => `${v} giây`} />
      <Toggle label="Retry budget: retry tối đa 10% tải mới" value={budget} onChange={setBudget} />
      <Toggle label="Load shedding: từ chối sớm phần thừa" value={shed} onChange={setShed} />
      <Chart series={[{ label: 'Tải tới server', values: r.offered.slice(0, at), tone: 'red', dash: '6 3' }, { label: 'Request làm xong', values: r.served.slice(0, at), tone: 'court' }]} length={TICKS} limit={{ value: CAPACITY, label: 'sức chứa' }} unit="request/s" xLabel={`giây ${at}`} mark={{ from: SPIKE.from, to: SPIKE.to, label: 'vọt tải' }} />
      <Stats>
        <Stat label="Tải lúc này" value={`${offered}/s`} />
        <Stat label="Làm xong" value={`${served}/s`} tone={served < LOAD ? 'red' : 'court'} />
      </Stats>
      <Controls runner={runner} onReset={reset} stepLabel="Bước 1 giây" />
      <Caption>{text}</Caption>
      <Txt v="small" tone="muted">Mô hình dòng chảy, không có hàng đợi: khi quá tải mà không shed, server làm xong khoảng sức chứa bình phương chia tải. Số liệu là ví dụ.</Txt>
    </>
  );
}

function Autoscaler() {
  const [delay, setDelay] = useState(6);
  const [countPending, setCountPending] = useState(false);
  const r = autoscale({ delay, countPending });
  const { at, runner, reset } = useCursor(TICKS, `${delay}-${countPending}`, 150);
  const now = at ? r.ready[at - 1] : 4;
  const tail = r.ready.slice(-20);
  const swings = Math.max(...tail) - Math.min(...tail) > 2;
  let text = `Giây 10, nhu cầu nhảy từ 4 lên ${NEED} máy. Autoscaler đặt thêm 35% phần thiếu mỗi giây, lệnh có hiệu lực sau ${delay} giây.`;
  if (at > 10)
    text =
      at < TICKS
        ? `Đang có ${now.toFixed(1)} máy, cần ${NEED}.${!countPending && now > NEED + 1 ? ' Thừa: các lệnh đặt trước vẫn đang tới.' : ''}`
        : swings
          ? 'Số máy dao động mãi: bộ điều khiển phản ứng theo tin cũ, đặt thêm trong khi hàng đã đặt chưa tới, rồi cắt quá tay.'
          : countPending
            ? 'Tính cả máy đang trên đường nên không đặt trùng: số máy tiến tới đích và đứng yên.'
            : 'Độ trễ ngắn: vượt một chút rồi ổn định.';
  return (
    <>
      <Slider label="Độ trễ từ lệnh tới hiệu lực" min={1} max={10} value={delay} onChange={setDelay} format={(v) => `${v} giây`} />
      <Toggle label="Tính cả máy đã đặt nhưng chưa tới" value={countPending} onChange={setCountPending} />
      <Chart series={[{ label: 'Máy đang chạy', values: r.ready.slice(0, at), tone: 'ink' }, { label: 'Máy cần', values: r.need.slice(0, at), tone: 'muted', dash: '6 3' }]} length={TICKS} unit="máy" xLabel={`giây ${at}`} yMax={32} />
      <Controls runner={runner} onReset={reset} stepLabel="Bước 1 giây" />
      <Caption>{text}</Caption>
      <Txt v="small" tone="muted">Rút gọn: số máy là số thực từ 1 đến 30, tăng và giảm cùng một độ trễ, không có cooldown.</Txt>
    </>
  );
}

export function FeedbackLoop({ props }: SimProps) {
  const [mode, setMode] = useState<'retry' | 'scale'>(props?.mode === 'scale' ? 'scale' : 'retry');
  return (
    <Panel>
      <Segmented label="Vòng phản hồi" value={mode} onChange={setMode} options={[{ value: 'retry', label: 'Retry và quá tải' }, { value: 'scale', label: 'Autoscaler trễ' }]} />
      {mode === 'retry' ? <Retries /> : <Autoscaler />}
    </Panel>
  );
}
