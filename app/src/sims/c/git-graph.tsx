import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { font, useTheme } from '../../theme';
import { Btn, Caption, Panel, Row, Segmented, Txt } from '../../ui';
import { Controls, Slider, useCursor } from '../b/kit';
import { rng } from '../b/rng.ts';
import { bisect, branch, commit, create, merge, reachable, rebase, reset, resetToReflog, switchTo, tip, type Repo } from './git-graph.logic.ts';

function Graph({ r }: { r: Repo }) {
  const { c } = useTheme();
  const list = Object.values(r.commits).sort((a, b) => a.seq - b.seq);
  const alive = reachable(r);
  const lanes = Math.max(...list.map((x) => x.lane), ...Object.values(r.lanes)) + 1;
  const x = (seq: number) => 30 + seq * 46;
  const y = (lane: number) => 28 + lane * 72;
  const width = x(r.seq - 1) + 44;
  const height = y(lanes - 1) + 48;
  const label = { fontFamily: font.body, fontSize: 11, textAnchor: 'middle' as const };
  return (
    <ScrollView horizontal>
      <View accessible accessibilityRole="image" accessibilityLabel={`Đồ thị commit. ${Object.entries(r.branches).map(([n, at]) => `${n} ở ${at}`).join(', ')}. HEAD ở ${r.head}.`}>
        <Svg width={width} height={height}>
          {list.flatMap((k) =>
            k.parents.map((p) => {
              const a = r.commits[p];
              const over = a.lane === k.lane && list.some((m) => m.lane === k.lane && m.seq > a.seq && m.seq < k.seq);
              const stroke = alive.has(k.id) ? c.ink : c.muted;
              const dash = alive.has(k.id) ? undefined : '4 3';
              return over ? (
                <Path key={k.id + p} d={`M ${x(a.seq)} ${y(a.lane)} Q ${(x(a.seq) + x(k.seq)) / 2} ${y(a.lane) - 34} ${x(k.seq)} ${y(k.lane)}`} fill="none" stroke={stroke} strokeWidth={1.5} strokeDasharray={dash} />
              ) : (
                <Line key={k.id + p} x1={x(a.seq)} y1={y(a.lane)} x2={x(k.seq)} y2={y(k.lane)} stroke={stroke} strokeWidth={1.5} strokeDasharray={dash} />
              );
            }),
          )}
          {list.map((k) => {
            const names = Object.entries(r.branches).filter(([, at]) => at === k.id).map(([n]) => n);
            const head = k.id === tip(r);
            return (
              <React.Fragment key={k.id}>
                <Circle cx={x(k.seq)} cy={y(k.lane)} r={15} fill={head ? c.markSoft : c.sheet} stroke={alive.has(k.id) ? c.ink : c.muted} strokeWidth={head ? 3 : 1.5} strokeDasharray={alive.has(k.id) ? undefined : '4 3'} />
                <SvgText x={x(k.seq)} y={y(k.lane) + 4} fill={c.text} {...label}>{k.id}</SvgText>
                {!alive.has(k.id) ? <SvgText x={x(k.seq)} y={y(k.lane) + 28} fill={c.muted} {...label}>mồ côi</SvgText> : null}
                {names.map((n, i) => (
                  <SvgText key={n} x={x(k.seq)} y={y(k.lane) + 28 + i * 13} fill={n === r.head ? c.red : c.text} {...label} fontFamily={n === r.head ? font.bold : font.body}>
                    {n === r.head ? `▲${n}` : n}
                  </SvgText>
                ))}
              </React.Fragment>
            );
          })}
        </Svg>
      </View>
    </ScrollView>
  );
}

function CommitGraph() {
  const [r, setR] = useState(create);
  const others = Object.keys(r.branches).filter((n) => n !== r.head);
  return (
    <Panel>
      <Graph r={r} />
      <Txt v="small" tone="muted">{`HEAD đang ở branch ${r.head} (dấu ▲, commit tô nền). Nét đứt, chữ "mồ côi": không branch nào dẫn tới.`}</Txt>
      <Row>
        <Btn small kind="primary" label="Commit" onPress={() => setR(commit)} />
        <Btn small label="Tạo branch" onPress={() => setR(branch)} />
        <Btn small label="Reset --hard HEAD~1" onPress={() => setR(reset)} />
        <Btn small kind="quiet" label="Làm lại" onPress={() => setR(create())} />
      </Row>
      {others.length === 0 ? (
        <Txt v="small" tone="muted">Tạo một branch để thử switch, merge và rebase.</Txt>
      ) : (
        others.map((n) => (
          <Row key={n}>
            <Btn small label={`Switch ${n}`} onPress={() => setR((s) => switchTo(s, n))} />
            <Btn small label={`Merge ${n} vào ${r.head}`} onPress={() => setR((s) => merge(s, n))} />
            <Btn small label={`Rebase ${r.head} lên ${n}`} onPress={() => setR((s) => rebase(s, n))} />
          </Row>
        ))
      )}
      <Caption>{r.note}</Caption>
      <View style={{ gap: 4 }}>
        <Txt v="small" strong>Reflog (mới nhất ở trên)</Txt>
        {r.reflog.slice(0, 6).map((e, i) => (
          <Row key={i}>
            <Txt v="mono">{`HEAD@{${i}} ${e.at}`}</Txt>
            <Txt v="small" style={{ flexShrink: 1 }}>{e.what}</Txt>
            {i > 0 ? <Btn small kind="quiet" label={`Reset về HEAD@{${i}}`} onPress={() => setR((s) => resetToReflog(s, i))} /> : null}
          </Row>
        ))}
      </View>
      <Txt v="small" tone="muted">
        Đơn giản hóa: không có file, index hay conflict; không detached HEAD; rebase bỏ merge commit. Git thật giữ reflog có hạn (mặc định 30 ngày cho commit mồ côi), sau đó mới dọn.
      </Txt>
    </Panel>
  );
}

function Bisect() {
  const { c } = useTheme();
  const [n, setN] = useState(32);
  const [seed, setSeed] = useState(3);
  const firstBad = 1 + rng(seed * 1009 + n).int(n);
  const checks = bisect(n, firstBad);
  const { at, runner, reset: rewind } = useCursor(checks.length, `${n}-${seed}`, 900);
  const last = at ? checks[at - 1] : null;
  const lo = last ? (last.bad ? last.lo : last.mid) : 0;
  const hi = last ? (last.bad ? last.mid : last.hi) : n;
  const done = at >= checks.length;
  let text = `Commit c0 chạy đúng, c${n} bị lỗi. Ở giữa có một commit làm hỏng. Bấm Bước để kiểm tra commit chính giữa.`;
  if (done) text = `Commit lỗi đầu tiên là c${hi}. Chỉ cần ${checks.length} lần kiểm tra, còn dò lần lượt từ c1 tốn ${Math.min(firstBad, n - 1)} lần.`;
  else if (last) text = `Kiểm tra c${last.mid}: ${last.bad ? 'bị lỗi, nên lỗi vào ở c' + last.mid + ' hoặc trước đó' : 'chạy đúng, nên lỗi vào sau nó'}. Còn ${hi - lo} ứng viên: một nửa đã bị loại.`;
  return (
    <Panel>
      <Slider label="Số commit cần dò" min={8} max={128} value={n} onChange={setN} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 3 }}>
        {Array.from({ length: n }, (_, i) => {
          const k = i + 1;
          const good = k <= lo;
          const bad = k >= hi;
          const found = done && k === hi;
          return (
            <View key={k} style={{ width: 30, height: 24, borderRadius: 3, borderWidth: last?.mid === k || found ? 2.5 : 1, borderColor: found ? c.red : last?.mid === k ? c.ink : c.line, backgroundColor: good ? c.courtSoft : bad ? c.redSoft : c.sheet, alignItems: 'center', justifyContent: 'center' }}>
              <Txt v="small" style={{ fontSize: 10, lineHeight: 12 }}>{`${good ? '✓' : bad ? '✗' : ''}${k}`}</Txt>
            </View>
          );
        })}
      </View>
      <Txt v="small" tone="muted">{`✓ đúng, ✗ lỗi, không dấu: chưa biết. Đã kiểm tra ${at} lần, tối đa ${Math.ceil(Math.log2(n))} lần.`}</Txt>
      <Controls runner={runner} onReset={rewind} />
      <Btn small label="Đổi commit lỗi" onPress={() => setSeed((s) => s + 1)} style={{ alignSelf: 'flex-start' }} />
      <Caption tone={done ? 'court' : 'mark'}>{text}</Caption>
      <Txt v="small" tone="muted">Giả định: lịch sử thẳng một hàng, mỗi lần kiểm tra cho kết quả chắc chắn, và lỗi đã vào thì ở lại.</Txt>
    </Panel>
  );
}

export function GitGraph() {
  const [mode, setMode] = useState<'graph' | 'bisect'>('graph');
  return (
    <View style={{ gap: 12 }}>
      <Segmented label="Chế độ" value={mode} onChange={setMode} options={[{ value: 'graph', label: 'Đồ thị commit' }, { value: 'bisect', label: 'git bisect' }]} />
      {mode === 'graph' ? <CommitGraph /> : <Bisect />}
    </View>
  );
}
