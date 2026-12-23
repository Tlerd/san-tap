import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';
import { Btn, Caption, Panel, Row, Toggle, Txt } from '../../ui';
import { useReducedMotion, useTheme } from '../../theme';
import { useSvgText, Range } from './kit';
import { LOAD, POD_CAP, REPLICAS, done, initial, ready, rollback, runToEnd, serves, stuck, tick, totalFailed, valid, type Config, type State } from './rolling-update.logic';

const W = 320;
const H = 90;

export default function RollingUpdate() {
  const { c } = useTheme();
  const text = useSvgText();
  const reduced = useReducedMotion();
  const [cfg, setCfg] = useState<Config>({ surge: 1, unavailable: 0, readiness: true, broken: false });
  const [history, setHistory] = useState<State[]>([initial(cfg)]);
  const [running, setRunning] = useState(false);
  const s = history[history.length - 1];
  const f = s.history[s.history.length - 1];
  const ok = valid(cfg);
  const over = done(s);
  const jam = stuck(s);
  const playing = running && ok && !over && !jam && !reduced;

  useEffect(() => {
    if (!playing) return;
    const id = setTimeout(() => setHistory((h) => [...h, tick(h[h.length - 1])]), 700);
    return () => clearTimeout(id);
  }, [playing, history]);

  const change = (patch: Partial<Config>) => {
    const next = { ...cfg, ...patch };
    setCfg(next);
    setHistory([initial(next)]);
    setRunning(false);
  };
  const step = () => setHistory([...history, tick(s)]);

  const caption = !ok
    ? 'maxSurge và maxUnavailable cùng bằng 0 thì Kubernetes từ chối: không được thêm pod, cũng không được bớt pod.'
    : jam
      ? cfg.readiness
        ? `Rollout kẹt: pod mới không bao giờ Ready nên pod cũ được giữ lại. Mỗi nhịp mất ${f.failed} request; Kubernetes không tự rollback, bạn bấm Rollback.`
        : `Kubernetes tưởng đã xong, nhưng ${f.failed}/${LOAD} request mỗi nhịp đang lỗi. Không có readiness probe thì pod hỏng vẫn nhận traffic.`
      : over
        ? `Xong: ${REPLICAS} pod v${s.target}. Tổng cộng ${totalFailed(s)} request lỗi.`
        : f.failed
          ? `${f.event} Mất ${f.failed} request vì ${f.inService > f.serving ? 'traffic vào pod chưa phục vụ được' : 'không đủ pod Ready cho tải'}.`
          : f.event;

  const bars = s.history.slice(-32);
  const bw = W / Math.max(bars.length, 16);

  return (
    <View style={{ gap: 12 }}>
      <Panel>
        <Range label="maxSurge (pod được tạo dư)" value={cfg.surge} min={0} max={4} onChange={(v) => change({ surge: v })} />
        <Range label="maxUnavailable (pod được thiếu)" value={cfg.unavailable} min={0} max={4} onChange={(v) => change({ unavailable: v })} />
        <Toggle label="Có readiness probe" value={cfg.readiness} onChange={(v) => change({ readiness: v })} />
        <Toggle label="Bản v2 bị hỏng" value={cfg.broken} onChange={(v) => change({ broken: v })} />
      </Panel>
      <Row>
        {reduced ? (
          <Btn small label="Tới cuối" disabled={!ok || over || jam} onPress={() => setHistory([...history, runToEnd(s)])} />
        ) : (
          <Btn small kind="primary" label={playing ? 'Tạm dừng' : 'Chạy'} disabled={!ok || over || jam} onPress={() => setRunning(!playing)} />
        )}
        <Btn small label="Bước" disabled={!ok || over || jam} onPress={step} />
        <Btn small tone="red" label="Rollback" disabled={s.target === 1 || s.history.length < 2} onPress={() => (setHistory([...history, rollback(s)]), setRunning(false))} />
        <Btn small label="Lùi" disabled={history.length === 1} onPress={() => (setHistory(history.slice(0, -1)), setRunning(false))} />
        <Btn small kind="quiet" label="Đặt lại" onPress={() => change({})} />
      </Row>
      <Caption tone={!ok || f.failed ? 'red' : over ? 'court' : 'mark'}>{caption}</Caption>
      <Panel>
        <Txt strong>Pod hiện tại (đích: v{s.target})</Txt>
        <Row>
          {s.pods.map((p) => {
            const isReady = ready(p, cfg);
            const works = serves(p, cfg);
            return (
              <View key={p.id} style={{ borderWidth: 2, borderStyle: isReady ? 'solid' : 'dashed', borderColor: isReady ? (works ? c.court : c.red) : c.line, backgroundColor: p.v === 2 ? c.inkSoft : c.sheet, borderRadius: 4, padding: 6, minWidth: 82 }}>
                <Txt v="small" strong>
                  v{p.v}
                </Txt>
                <Txt v="small" style={{ fontSize: 12 }}>
                  {isReady ? (works ? '✓ Ready' : '✗ nhận request, lỗi') : '… chưa Ready'}
                </Txt>
              </View>
            );
          })}
        </Row>
      </Panel>
      <Panel>
        <Txt strong>Theo thời gian</Txt>
        <Svg width="100%" viewBox={`0 0 ${W} ${H + 14}`} style={{ aspectRatio: W / (H + 14) }} accessibilityLabel={`Năng lực phục vụ và request lỗi theo nhịp. Hiện lỗi ${f.failed} request mỗi nhịp.`}>
          <Line x1={0} y1={0.5} x2={W} y2={0.5} stroke={c.line} strokeDasharray="4 3" />
          {bars.map((b, i) => {
            const good = ((LOAD - b.failed) / LOAD) * H;
            return (
              <React.Fragment key={b.t}>
                <Rect x={i * bw + 1} y={H - good} width={bw - 2} height={good} fill={c.court} />
                <Rect x={i * bw + 1} y={0} width={bw - 2} height={H - good} fill={c.redSoft} stroke={b.failed ? c.red : 'none'} strokeWidth={b.failed ? 1 : 0} />
              </React.Fragment>
            );
          })}
          <SvgText x={0} y={H + 12} {...text}>cột đặc: phục vụ được · ô viền: lỗi</SvgText>
        </Svg>
        <Txt v="small">
          Nhịp {f.t}: {f.inService} pod đang nhận traffic, {f.serving} pod phục vụ được. Tổng lỗi: {totalFailed(s)}.
        </Txt>
        <Txt v="small" tone="muted">
          Ví dụ: {LOAD} request mỗi nhịp, mỗi pod chịu {POD_CAP}, app cần 3 nhịp để khởi động. Mô hình bỏ qua liveness probe và thời gian tắt pod.
        </Txt>
      </Panel>
    </View>
  );
}
