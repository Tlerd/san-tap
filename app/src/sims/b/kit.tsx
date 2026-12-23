import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Svg, { Line, Polyline, Text as SvgText } from 'react-native-svg';
import { font, radius, space, toneColors, useReducedMotion, useTheme, type Tone } from '../../theme';
import { Btn, Chip, Row, Slider as UiSlider, Txt } from '../../ui';

/** ui/Slider sets flexBasis 220, which is a height inside a column. A row makes it a width. */
export const Slider = (props: React.ComponentProps<typeof UiSlider>) => (
  <Row>
    <UiSlider {...props} />
  </Row>
);

export type Runner = { running: boolean; done: boolean; reduced: boolean; toggle: () => void; step: () => void; pause: () => void };

/**
 * Drives a sim. `advance(n)` moves n steps. With reduced motion, "Chạy" jumps `block` steps at once
 * and starts no timer.
 */
export function useRunner(advance: (n: number) => void, { done = false, ms = 600, block = 10 }: { done?: boolean; ms?: number; block?: number } = {}): Runner {
  const reduced = useReducedMotion();
  const [running, setRunning] = useState(false);
  const latest = useRef(advance);
  latest.current = advance;
  useEffect(() => {
    if (done) setRunning(false);
  }, [done]);
  useEffect(() => {
    if (!running || done) return;
    const id = setInterval(() => latest.current(1), ms);
    return () => clearInterval(id);
  }, [running, done, ms]);
  const pause = useCallback(() => setRunning(false), []);
  return {
    running,
    done,
    reduced,
    pause,
    toggle: () => (reduced ? latest.current(block) : setRunning((r) => !r)),
    step: () => {
      setRunning(false);
      latest.current(1);
    },
  };
}

export function Controls({ runner, onReset, stepLabel = 'Bước' }: { runner: Runner; onReset: () => void; stepLabel?: string }) {
  return (
    <Row>
      <Btn small kind="primary" disabled={runner.done} label={runner.running ? 'Tạm dừng' : runner.reduced ? 'Chạy nhanh' : 'Chạy'} onPress={runner.toggle} />
      <Btn small disabled={runner.done} label={stepLabel} onPress={runner.step} />
      <Btn
        small
        kind="quiet"
        label="Làm lại"
        onPress={() => {
          runner.pause();
          onReset();
        }}
      />
    </Row>
  );
}

/** A cursor over a precomputed run of `length` steps. Changing `runKey` rewinds it. */
export function useCursor(length: number, runKey: string, ms?: number) {
  const [state, setState] = useState({ key: runKey, at: 0 });
  const at = state.key === runKey ? state.at : 0;
  const runner = useRunner((n) => setState((s) => ({ key: runKey, at: Math.min(length, (s.key === runKey ? s.at : 0) + n) })), { done: at >= length, ms, block: length });
  const { pause } = runner;
  useEffect(() => pause(), [runKey, pause]);
  return { at, runner, reset: () => setState({ key: runKey, at: 0 }) };
}

export function Stat({ label, value, tone }: { label: string; value: string; tone?: Tone }) {
  const { c } = useTheme();
  return (
    <View style={{ flexGrow: 1, flexBasis: 130, borderWidth: 1, borderColor: c.grid, borderRadius: radius.sheet, padding: space.sm }}>
      <Txt v="small" tone="muted">{label}</Txt>
      <Txt v="h3" tone={tone} strong>{value}</Txt>
    </View>
  );
}

export const Stats = ({ children }: { children: React.ReactNode }) => <Row style={{ alignItems: 'stretch' }}>{children}</Row>;

/** A named box with its state written in words, so that colour is never the only signal. */
export function Node({ title, status, tone = 'muted', children }: { title: string; status: string; tone?: Tone; children?: React.ReactNode }) {
  const { c } = useTheme();
  const t = toneColors(c, tone);
  return (
    <View style={{ flexGrow: 1, flexBasis: 130, borderWidth: 1.5, borderColor: t.fg, backgroundColor: t.bg, borderRadius: radius.control, padding: space.sm, gap: 2 }}>
      <Txt v="small" strong>{title}</Txt>
      <Txt v="small" tone={tone}>{status}</Txt>
      {children}
    </View>
  );
}

export type LogItem = { who: string; text: string; bad?: boolean };

/** Timeline of the events revealed so far; the newest is at the bottom. */
export function Timeline({ items, empty }: { items: LogItem[]; empty: string }) {
  const { c } = useTheme();
  if (items.length === 0) return <Txt v="small" tone="muted">{empty}</Txt>;
  return (
    <View style={{ gap: 6 }}>
      {items.map((e, i) => (
        <View key={i} style={{ borderLeftWidth: i === items.length - 1 ? 4 : 2, borderLeftColor: e.bad ? c.red : c.ink, paddingLeft: space.sm }}>
          <Row>
            <Txt v="small" strong>{e.who}</Txt>
            {e.bad ? <Chip label="sự cố" tone="red" /> : null}
          </Row>
          <Txt v="small">{e.text}</Txt>
        </View>
      ))}
    </View>
  );
}

export type Series = { label: string; values: number[]; tone: Tone; dash?: string };

/** Line chart on ruled paper. Series differ by dash pattern and label, not only by colour. */
export function Chart({ series, length, limit, height = 150, unit, xLabel, yMax, mark }: {
  series: Series[];
  length: number;
  unit: string;
  xLabel: string;
  limit?: { value: number; label: string };
  height?: number;
  yMax?: number;
  mark?: { from: number; to: number; label: string };
}) {
  const { c } = useTheme();
  const [width, setWidth] = useState(300);
  const top = yMax ?? Math.max(1, limit ? limit.value * 1.25 : 0, ...series.flatMap((s) => s.values)) * 1.05;
  const left = 38;
  const base = height - 18;
  const x = (i: number) => left + (i / Math.max(1, length - 1)) * (width - left - 4);
  const y = (v: number) => base - (Math.min(v, top) / top) * (base - 8);
  const color = (t: Tone) => toneColors(c, t).fg;
  const label = { fill: c.muted, fontSize: 11, fontFamily: font.body };
  const summary = series.map((s) => `${s.label}: ${s.values.length ? Math.round(s.values[s.values.length - 1]) : 0} ${unit}`).join(', ');
  return (
    <View style={{ gap: 4 }} onLayout={(e) => setWidth(e.nativeEvent.layout.width || 300)}>
      <View accessible accessibilityRole="image" accessibilityLabel={`Biểu đồ. ${summary}`}>
        <Svg width={width} height={height}>
          {[0, 0.25, 0.5, 0.75, 1].map((f) => (
            <Line key={f} x1={left} x2={width - 4} y1={y(top * f)} y2={y(top * f)} stroke={c.grid} strokeWidth={1} />
          ))}
          {[0, 0.5, 1].map((f) => (
            <SvgText key={f} x={left - 4} y={y(top * f) + 4} textAnchor="end" {...label}>{String(Math.round(top * f))}</SvgText>
          ))}
          {mark ? (
            <>
              <Line x1={x(mark.from)} x2={x(mark.from)} y1={8} y2={base} stroke={c.muted} strokeDasharray="2 3" />
              <Line x1={x(mark.to)} x2={x(mark.to)} y1={8} y2={base} stroke={c.muted} strokeDasharray="2 3" />
              <SvgText x={x(mark.from) + 3} y={16} {...label}>{mark.label}</SvgText>
            </>
          ) : null}
          {limit ? (
            <>
              <Line x1={left} x2={width - 4} y1={y(limit.value)} y2={y(limit.value)} stroke={c.text} strokeWidth={1.5} strokeDasharray="7 4" />
              <SvgText x={width - 6} y={y(limit.value) - 4} textAnchor="end" {...label} fill={c.text}>{limit.label}</SvgText>
            </>
          ) : null}
          {series.map((s) =>
            s.values.length > 1 ? (
              <Polyline key={s.label} points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')} fill="none" stroke={color(s.tone)} strokeWidth={2} strokeDasharray={s.dash} />
            ) : null,
          )}
          <SvgText x={width - 4} y={height - 4} textAnchor="end" {...label}>{xLabel}</SvgText>
        </Svg>
      </View>
      <Row gap={space.md}>
        {series.map((s) => (
          <Row key={s.label} gap={6} wrap={false}>
            <Svg width={24} height={8}>
              <Line x1={0} x2={24} y1={4} y2={4} stroke={color(s.tone)} strokeWidth={3} strokeDasharray={s.dash} />
            </Svg>
            <Txt v="small">{s.label}</Txt>
          </Row>
        ))}
      </Row>
    </View>
  );
}
