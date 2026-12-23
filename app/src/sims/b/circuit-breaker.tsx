import React, { useState } from 'react';
import { Caption, Meter, Panel, Row, Toggle, Txt } from '../../ui';
import { Controls, Node, Stat, Stats, useRunner, Slider } from './kit';
import { BULKHEAD, POOL, TIMEOUT_MS, create, held, listHealth, step, type Input, type Phase, type State } from './circuit-breaker.logic.ts';

const PHASE: Record<Phase, string> = { closed: 'đóng (closed): cho gọi', open: 'mở (open): từ chối ngay', 'half-open': 'nửa mở (half-open): thử 3 lời gọi' };
const fresh = () => ({ on: create(), off: create() });

function Pool({ title, s, bulkhead }: { title: string; s: State; bulkhead: boolean }) {
  const health = listHealth(s);
  return (
    <Node title={title} status={`${held(s)}/${POOL} thread bị giữ`} tone={held(s) >= POOL - 2 ? 'red' : 'muted'}>
      <Row wrap={false}>
        <Meter label={`Thread bị giữ ${title}`} tone={held(s) >= POOL - 2 ? 'red' : 'ink'} value={held(s) / POOL} />
      </Row>
      {bulkhead ? <Txt v="small">{`Thanh toán: ${held(s, 'pay')}/${BULKHEAD}, xem lịch: ${held(s, 'list')}/${POOL - BULKHEAD}`}</Txt> : null}
      <Txt v="small" strong>{`Xem lịch sân: ${health === 1 ? 'trả lời tốt' : health === 0 ? 'không trả lời' : `chỉ ${Math.round(health * 100)}% được trả lời`}`}</Txt>
    </Node>
  );
}

export function CircuitBreaker() {
  const [errorRate, setErrorRate] = useState(0);
  const [latencyMs, setLatency] = useState(5000);
  const [threshold, setThreshold] = useState(50);
  const [openS, setOpenS] = useState(5);
  const [bulkhead, setBulkhead] = useState(false);
  const [box, setBox] = useState(fresh);
  const input: Input = { errorRate: errorRate / 100, latencyMs, threshold: threshold / 100, openMs: openS * 1000, breaker: true, bulkhead };
  const runner = useRunner(
    (n) =>
      setBox((b) => {
        let { on, off } = b;
        for (let i = 0; i < n * 5; i++) {
          on = step(on, input);
          off = step(off, { ...input, breaker: false });
        }
        return { on, off };
      }),
    { ms: 500, block: 10, done: box.on.t >= 120_000 },
  );
  const { on, off } = box;

  let text = `Mỗi giây có 20 request thanh toán và 10 request xem lịch sân, chung ${POOL} thread. Bấm "Chạy" (số ví dụ).`;
  if (on.t > 0) {
    if (on.phase === 'open') text = 'Breaker đang mở: thanh toán lỗi ngay và không giữ thread nào. Phía không có breaker vẫn chờ dependency.';
    else if (on.phase === 'half-open') text = 'Hết thời gian mở. Breaker cho vài lời gọi thử đi qua: ổn thì đóng lại, lỗi thì mở tiếp.';
    else if (listHealth(off) < 1 && !bulkhead) text = 'Dependency chậm giữ hết thread, nên cả trang xem lịch sân không liên quan cũng chết theo.';
    else if (bulkhead && held(off, 'pay') >= BULKHEAD) text = 'Bulkhead chỉ cho thanh toán dùng nửa số thread, nên xem lịch sân vẫn chạy.';
    else text = 'Breaker đóng: lời gọi đi qua và được đếm vào cửa sổ 20 kết quả gần nhất.';
  }

  return (
    <Panel>
      <Slider label="Dependency: tỉ lệ lỗi" min={0} max={100} step={5} value={errorRate} onChange={setErrorRate} format={(v) => `${v}%`} />
      <Slider label={`Dependency: độ trễ (timeout ${TIMEOUT_MS / 1000}s)`} min={100} max={6000} step={100} value={latencyMs} onChange={setLatency} format={(v) => `${v}ms`} />
      <Slider label="Ngưỡng lỗi để mở breaker" min={10} max={100} step={5} value={threshold} onChange={setThreshold} format={(v) => `${v}%`} />
      <Slider label="Thời gian mở" min={1} max={20} value={openS} onChange={setOpenS} format={(v) => `${v}s`} />
      <Toggle label={`Bulkhead: thanh toán dùng tối đa ${BULKHEAD} thread`} value={bulkhead} onChange={setBulkhead} />
      <Controls runner={runner} onReset={() => setBox(fresh())} stepLabel="+0,5 giây" />
      <Txt v="small" tone="muted">{`Giây ${(on.t / 1000).toFixed(1)}`}</Txt>
      <Node title="Breaker" status={PHASE[on.phase]} tone={on.phase === 'closed' ? 'court' : on.phase === 'open' ? 'red' : 'mark'} />
      <Stats>
        <Pool title="Có breaker" s={on} bulkhead={bulkhead} />
        <Pool title="Không breaker" s={off} bulkhead={bulkhead} />
      </Stats>
      <Stats>
        <Stat label="Lỗi ngay (có breaker)" value={String(on.pay.fast)} />
        <Stat label="Thanh toán xong: có / không" value={`${on.pay.ok} / ${off.pay.ok}`} />
        <Stat label="Xem lịch bị rớt: có / không" value={`${on.list.noThread} / ${off.list.noThread}`} />
      </Stats>
      <Caption>{text}</Caption>
    </Panel>
  );
}
