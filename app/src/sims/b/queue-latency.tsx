import React, { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { font, useTheme } from '../../theme';
import { Caption, Panel, Toggle, Txt } from '../../ui';
import { Chart, Controls, Stat, Stats, useRunner, Slider } from './kit';
import { WARMUP_MS, createSim, mmcMeanMs, stats, step, type Params, type State } from './queue-latency.logic.ts';

const MAX_S = 120;
const pct = (v: number) => `${Math.round(v * 100)}%`;
const ms = (v: number) => (v >= 10000 ? `${(v / 1000).toFixed(0)}s` : `${Math.round(v)}ms`);

/** Theory curve (M/M/c): mean latency against utilization. The dot is the current load. */
function Curve({ rho, workers, serviceMs, measured }: { rho: number; workers: number; serviceMs: number; measured: number | null }) {
  const { c } = useTheme();
  const [width, setWidth] = useState(300);
  const top = serviceMs * 10;
  const x = (r: number) => 8 + r * (width - 16);
  const y = (v: number) => 112 - (Math.min(v, top) / top) * 100;
  const label = { fill: c.muted, fontSize: 11, fontFamily: font.body };
  const points = Array.from({ length: 100 }, (_, i) => `${x(i / 100)},${y(mmcMeanMs(i / 100, workers, serviceMs))}`).join(' ');
  const theory = mmcMeanMs(Math.min(rho, 0.99), workers, serviceMs);
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width || 300)} accessible accessibilityRole="image" accessibilityLabel={`Đường lý thuyết: ở mức tải ${pct(rho)}, latency trung bình ${rho >= 1 ? 'tăng mãi' : ms(theory)}.`}>
      <Svg width={width} height={130}>
        <Line x1={8} x2={width - 8} y1={112} y2={112} stroke={c.grid} />
        <Line x1={x(1)} x2={x(1)} y1={8} y2={112} stroke={c.text} strokeDasharray="6 4" />
        <Polyline points={points} fill="none" stroke={c.ink} strokeWidth={2} />
        <Circle cx={x(Math.min(rho, 1))} cy={y(rho >= 1 ? top : theory)} r={6} fill={c.mark} stroke={c.text} />
        {measured !== null ? <Circle cx={x(Math.min(rho, 1))} cy={y(measured)} r={4} fill="none" stroke={c.red} strokeWidth={2} /> : null}
        <SvgText x={8} y={12} {...label}>{`latency trung bình, đỉnh ${ms(top)}`}</SvgText>
        <SvgText x={width - 8} y={126} textAnchor="end" {...label}>tải 100%</SvgText>
        <SvgText x={8} y={126} {...label}>0%</SvgText>
      </Svg>
    </View>
  );
}

export function QueueLatency() {
  const [lambda, setLambda] = useState(80);
  const [workers, setWorkers] = useState(10);
  const [serviceMs, setServiceMs] = useState(100);
  const [limited, setLimited] = useState(false);
  const [limit, setLimit] = useState(20);
  const [timeoutMs, setTimeoutMs] = useState(1000);
  const p: Params = { lambda, workers, serviceMs, limit: limited ? limit : null, timeoutMs };
  const key = Object.values(p).join();
  const [box, setBox] = useState<{ key: string; s: State }>(() => ({ key, s: createSim(p) }));
  const s = box.key === key ? box.s : createSim(p);
  const advance = (n: number) =>
    setBox((b) => {
      let next = b.key === key ? b.s : createSim(p);
      for (let i = 0; i < n && next.t < MAX_S * 1000; i++) next = step(next, p);
      return { key, s: next };
    });
  const runner = useRunner(advance, { done: s.t >= MAX_S * 1000, ms: 300, block: 60 });
  const r = stats(s, p);
  const rho = (lambda * serviceMs) / 1000 / workers;
  const measuring = s.t > WARMUP_MS;

  let text = `Tải đưa vào bằng ${pct(rho)} sức làm. Bấm "Chạy"; ${WARMUP_MS / 1000} giây đầu chỉ để khởi động.`;
  if (measuring) {
    if (rho >= 1 && !limited) text = `Đến nhanh hơn làm xong nên hàng đợi dài mãi (${s.queue.length} đang chờ). Server vẫn bận, nhưng phần lớn kết quả về sau timeout.`;
    else if (limited && r.rejectRate > 0.01) text = `Giới hạn đồng thời từ chối ${pct(r.rejectRate)} request ngay từ cửa, nên những request được nhận không phải chờ lâu.`;
    else if (rho >= 0.85) text = `Gần 100% tải, chỉ một đợt dồn nhỏ cũng tạo hàng đợi: p99 là ${ms(r.p99)} dù việc chỉ tốn ${serviceMs}ms.`;
    else text = `Còn dư sức nên ít phải chờ. Theo Little: ${r.lambda.toFixed(1)} req/s × ${r.W.toFixed(3)}s = ${(r.lambda * r.W).toFixed(2)} request đang ở trong hệ thống.`;
  }

  return (
    <Panel>
      <Slider label="Tốc độ đến (λ)" min={10} max={200} step={5} value={lambda} onChange={setLambda} format={(v) => `${v} req/s`} />
      <Slider label="Số worker" min={1} max={20} value={workers} onChange={setWorkers} />
      <Slider label="Thời gian xử lý trung bình" min={10} max={200} step={10} value={serviceMs} onChange={setServiceMs} format={(v) => `${v}ms`} />
      <Slider label="Client timeout" min={100} max={5000} step={100} value={timeoutMs} onChange={setTimeoutMs} format={(v) => `${v}ms`} />
      <Toggle label="Giới hạn số request đồng thời" value={limited} onChange={setLimited} />
      {limited ? <Slider label="Tối đa trong hệ thống (đang làm + đang chờ)" min={1} max={100} value={limit} onChange={setLimit} /> : null}
      <Controls runner={runner} onReset={() => setBox({ key, s: createSim(p) })} stepLabel="+1 giây" />
      <Txt v="small" tone="muted">{`Giây ${s.t / 1000} trên ${MAX_S} (số ví dụ)`}</Txt>
      <Stats>
        <Stat label="Utilization" value={pct(r.utilization)} />
        <Stat label="p50" value={ms(r.p50)} />
        <Stat label="p99" value={ms(r.p99)} />
        <Stat label="Đang chờ" value={String(s.queue.length)} />
        <Stat label="Throughput" value={`${r.throughput.toFixed(0)}/s`} />
        <Stat label="Goodput (kịp timeout)" value={`${r.goodput.toFixed(0)}/s`} tone="court" />
        <Stat label="Bị từ chối" value={pct(r.rejectRate)} />
      </Stats>
      <Chart length={MAX_S} unit="request" xLabel={`giây 0 tới ${MAX_S}`} height={110} series={[{ label: 'độ dài hàng đợi', tone: 'ink', values: s.history.map((h) => h.queue) }]} />
      <Txt v="small" strong>Little's Law: L = λ × W</Txt>
      <Stats>
        <Stat label="L đo trực tiếp" value={r.L.toFixed(2)} />
        <Stat label="λ × W (λ: số xong mỗi giây)" value={(r.lambda * r.W).toFixed(2)} />
        <Stat label="W trung bình" value={ms(r.W * 1000)} />
      </Stats>
      <Curve rho={rho} workers={workers} serviceMs={serviceMs} measured={measuring ? r.W * 1000 : null} />
      <Txt v="small" tone="muted">Đường và chấm vàng là lý thuyết khi không có giới hạn. Vòng đỏ là số đo được.</Txt>
      <Caption>{text}</Caption>
    </Panel>
  );
}
