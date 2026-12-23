import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';
import { Caption, Panel, Txt } from '../../ui';
import { useTheme } from '../../theme';
import { Bar, Transport, useRun, useSvgText, Range } from './kit';
import { formatKB, memoryKB, simulate } from './goroutine-scheduler.logic';

const W = 320;
const LEFT = 26;
const ROW = 22;

export default function GoroutineScheduler() {
  const { c } = useTheme();
  const text = useSvgText();
  const [g, setG] = useState(8);
  const [p, setP] = useState(4);
  const [io, setIo] = useState(5);
  const r = useMemo(() => simulate({ g, p, io: io / 10 }), [g, p, io]);
  const run = useRun(r.ticks.length, `${g}-${p}-${io}`, 500);
  const t = r.ticks[run.i];
  const cell = (W - LEFT) / r.ticks.length;
  const fills = [c.inkSoft, c.courtSoft, c.markSoft, c.redSoft, c.sunken, c.grid];
  const mem = memoryKB(g);
  const big = memoryKB(10_000);
  const idle = t.run.filter((x) => x === null).length;
  const caption = t.stole.length
    ? `Nhịp ${run.i + 1}: ${t.stole.map((s) => `P${s.thief} rảnh nên trộm ${s.n} goroutine của P${s.from}`).join('; ')}. Nhờ vậy lõi không ngồi không.`
    : idle && t.parked.length
      ? `Nhịp ${run.i + 1}: ${idle} P rảnh vì ${t.parked.length} goroutine đang chờ IO. Chờ IO không giữ P, nên có việc khác là chạy ngay.`
      : t.parked.length
        ? `Nhịp ${run.i + 1}: ${t.parked.length} goroutine chờ IO đã rời P, goroutine khác được chạy thay.`
        : `Nhịp ${run.i + 1}: ${p - idle}/${p} P đang chạy. Cả lượt mất ${r.ticks.length} nhịp, CPU bận ${Math.round(r.utilization * 100)}%.`;

  return (
    <View style={{ gap: 12 }}>
      <Panel>
        <Range label="Số goroutine (G)" value={g} min={1} max={40} onChange={setG} />
        <Range label="Số P (lõi CPU Go dùng)" value={p} min={1} max={8} onChange={setP} />
        <Range label="Phần thời gian chờ IO" value={io} min={0} max={8} onChange={setIo} format={(v) => `${v * 10}%`} />
      </Panel>
      <Transport run={run} />
      <Caption>{caption}</Caption>
      <Panel>
        <Txt strong>Dòng thời gian từng P (số là goroutine, ô trống là rảnh)</Txt>
        <Svg width="100%" height={p * ROW + 4} viewBox={`0 0 ${W} ${p * ROW + 4}`} accessibilityLabel={`Dòng thời gian của ${p} P trong ${r.ticks.length} nhịp`}>
          {Array.from({ length: p }, (_, i) => (
            <React.Fragment key={i}>
              <SvgText x={0} y={i * ROW + 15} {...text}>{`P${i}`}</SvgText>
              <Line x1={LEFT} y1={i * ROW + ROW - 1} x2={W} y2={i * ROW + ROW - 1} stroke={c.grid} />
              {r.ticks.slice(0, run.i + 1).map((tick, x) => {
                const id = tick.run[i];
                if (id === null) return null;
                return (
                  <React.Fragment key={x}>
                    <Rect x={LEFT + x * cell} y={i * ROW + 2} width={cell} height={ROW - 4} fill={fills[id % fills.length]} stroke={c.ink} strokeWidth={cell > 4 ? 0.7 : 0.2} />
                    {cell >= 11 && (
                      <SvgText x={LEFT + x * cell + cell / 2} y={i * ROW + 15} textAnchor="middle" {...text} fontSize={9}>
                        {id}
                      </SvgText>
                    )}
                  </React.Fragment>
                );
              })}
            </React.Fragment>
          ))}
        </Svg>
        {t.run.map((id, i) => (
          <Txt key={i} v="mono" style={{ fontSize: 12.5 }}>
            P{i}: {id === null ? 'rảnh' : `chạy G${id}`} · hàng đợi: {t.queues[i].length ? t.queues[i].map((x) => `G${x}`).join(' ') : 'trống'}
          </Txt>
        ))}
        <Txt v="mono" style={{ fontSize: 12.5 }}>
          Đang chờ IO: {t.parked.length ? t.parked.map((x) => `G${x}`).join(' ') : 'không'} · đã xong: {t.done}/{g}
        </Txt>
        <Txt v="small" tone="muted">
          Cả lượt: {r.ticks.length} nhịp, {r.steals} lần trộm việc. Mô hình đơn giản: bỏ qua preemption và hàng đợi chung.
        </Txt>
      </Panel>
      <Panel>
        <Txt strong>So với "mỗi request một thread" (bộ nhớ stack, ví dụ)</Txt>
        <Bar label={`${g} goroutine × 2 KB`} value={formatKB(mem.goroutines)} fraction={mem.goroutines / mem.threads} color={c.court} />
        <Bar label={`${g} thread × 1 MB`} value={formatKB(mem.threads)} fraction={1} color={c.red} />
        <Txt v="small">
          Với 10.000 request cùng chờ: goroutine khoảng {formatKB(big.goroutines)}, thread khoảng {formatKB(big.threads)}.
        </Txt>
      </Panel>
    </View>
  );
}
