// Đồ dùng chung cho các mô phỏng trong sims/a: chạy từng bước và vài mảnh vẽ.
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Btn, Row, Slider, Txt } from '../../ui';
import { font, useReducedMotion, useTheme } from '../../theme';

/** Vị trí bước 0..length-1. Đổi `key` (đầu vào khác) thì quay về đầu. */
export function useRun(length: number, key: string, ms = 900) {
  const [state, setState] = useState({ key, i: 0, running: false });
  const cur = state.key === key ? state : { key, i: 0, running: false };
  const last = Math.max(0, length - 1);
  const i = Math.min(cur.i, last);
  const reduced = useReducedMotion();
  const running = cur.running && i < last && !reduced;
  useEffect(() => {
    if (!running) return;
    const id = setTimeout(() => setState({ key, i: i + 1, running: i + 1 < last }), ms);
    return () => clearTimeout(id);
  }, [running, i, key, last, ms]);
  const go = (n: number, run = false) => setState({ key, i: Math.max(0, Math.min(last, n)), running: run });
  return {
    i,
    last,
    running,
    reduced,
    play: () => go(i >= last ? 0 : i, true),
    pause: () => go(i),
    step: () => go(i + 1),
    back: () => go(i - 1),
    reset: () => go(0),
    end: () => go(last),
  };
}

export function Transport({ run }: { run: ReturnType<typeof useRun> }) {
  return (
    <Row>
      {run.reduced ? (
        <Btn small label="Tới cuối" onPress={run.end} disabled={run.i >= run.last} />
      ) : (
        <Btn small kind="primary" label={run.running ? 'Tạm dừng' : 'Chạy'} onPress={run.running ? run.pause : run.play} />
      )}
      <Btn small label="Lùi" onPress={run.back} disabled={run.i === 0} />
      <Btn small label="Bước" onPress={run.step} disabled={run.i >= run.last} />
      <Btn small kind="quiet" label="Đặt lại" onPress={run.reset} disabled={run.i === 0} />
      <Txt v="small" tone="muted">
        {run.i + 1}/{run.last + 1}
      </Txt>
    </Row>
  );
}

/** Thanh ngang có nhãn chữ, để màu không phải tín hiệu duy nhất. */
export function Bar({ label, value, fraction, strong, color }: { label: string; value: string; fraction: number; strong?: boolean; color?: string }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 2 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
        <Txt v="small" strong={strong} style={{ flexShrink: 1 }}>
          {label}
        </Txt>
        <Txt v="small" tone="muted" style={{ textAlign: 'right' }}>
          {value}
        </Txt>
      </View>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: c.sunken }}>
        <View style={{ width: `${Math.max(1, Math.min(100, fraction * 100))}%`, height: 8, borderRadius: 4, backgroundColor: color ?? c.ink }} />
      </View>
    </View>
  );
}

export function useSvgText() {
  const { c } = useTheme();
  return { fill: c.text, fontFamily: font.body, fontSize: 11 };
}

/** Slider của ui đặt flexBasis 220, trong cột thì thành chiều cao 220px. Bọc trong một hàng để nó là chiều rộng. */
export function Range(props: React.ComponentProps<typeof Slider>) {
  return (
    <View style={{ flexDirection: 'row' }}>
      <Slider {...props} />
    </View>
  );
}
