import React, { useState } from 'react';
import { View } from 'react-native';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';
import { font, useTheme } from '../../theme';
import { Caption, Panel, Toggle, Txt } from '../../ui';
import { Controls, Node, Stats, Timeline, useCursor, Slider } from './kit';
import { PAUSE_AT, WORK, run } from './lease-fencing.logic.ts';

function Bars({ ttl, pause, expired, now }: { ttl: number; pause: number; expired: boolean; now: number }) {
  const { c } = useTheme();
  const [width, setWidth] = useState(300);
  const end = Math.max(WORK + pause, expired ? ttl + WORK : ttl) + 2;
  const x = (t: number) => 26 + (t / end) * (width - 30);
  const label = { fill: c.text, fontSize: 11, fontFamily: font.body };
  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width || 300)}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Worker 1 ghi ở giây ${WORK + pause}. Lease hết hạn ở giây ${ttl}.`}
    >
      <Svg width={width} height={92}>
        <SvgText x={0} y={22} {...label}>W1</SvgText>
        <SvgText x={0} y={52} {...label}>W2</SvgText>
        <Rect x={x(0)} y={10} width={x(WORK + pause) - x(0)} height={16} fill={c.inkSoft} stroke={c.ink} />
        {pause > 0 ? (
          <>
            <Rect x={x(PAUSE_AT)} y={10} width={x(PAUSE_AT + pause) - x(PAUSE_AT)} height={16} fill={c.redSoft} stroke={c.red} strokeDasharray="4 3" />
            <SvgText x={x(PAUSE_AT) + 3} y={22} {...label}>GC</SvgText>
          </>
        ) : null}
        {expired ? <Rect x={x(ttl)} y={40} width={x(ttl + WORK) - x(ttl)} height={16} fill={c.courtSoft} stroke={c.court} /> : null}
        <Line x1={x(ttl)} x2={x(ttl)} y1={2} y2={66} stroke={c.text} strokeWidth={1.5} strokeDasharray="6 4" />
        <SvgText x={x(ttl)} y={78} textAnchor="middle" {...label}>{`TTL ${ttl}s`}</SvgText>
        <Line x1={x(now)} x2={x(now)} y1={2} y2={66} stroke={c.mark} strokeWidth={3} />
        <SvgText x={width - 2} y={90} textAnchor="end" {...label}>{`giây ${now}`}</SvgText>
      </Svg>
    </View>
  );
}

export function LeaseFencing() {
  const [ttl, setTtl] = useState(10);
  const [pause, setPause] = useState(20);
  const [fencing, setFencing] = useState(false);
  const result = run({ ttl, pause, fencing });
  const { at, runner, reset } = useCursor(result.events.length, [ttl, pause, fencing].join(), 1000);
  const shown = result.events.slice(0, at);
  const last = shown[at - 1];
  const done = at === result.events.length;

  let text = 'Kéo độ dài GC pause cho vượt TTL, rồi bấm "Bước".';
  if (last) text = last.text;
  if (done)
    text = {
      ok: 'Worker 1 ghi xong khi lease còn hạn, nên không ai chen vào.',
      'zombie-accepted': 'Ghi của zombie được nhận và đè lên Worker 2: hết hạn lease không tự ngăn được ai ghi.',
      'zombie-refused': 'Storage từ chối zombie vì token 33 cũ hơn 34. Việc kiểm tra nằm ở nơi ghi, không ở worker.',
      overlap: 'Worker 1 ghi sau khi lease hết hạn nhưng trước Worker 2. Storage chưa thấy token 34 nên vẫn nhận, rồi Worker 2 ghi đè.',
    }[result.outcome];

  return (
    <Panel>
      <Slider label="TTL của lease (ví dụ)" min={5} max={30} value={ttl} onChange={setTtl} format={(v) => `${v}s`} />
      <Slider label="Worker 1 dừng vì GC" min={0} max={40} value={pause} onChange={setPause} format={(v) => `${v}s`} />
      <Toggle label="Storage kiểm tra fencing token" value={fencing} onChange={setFencing} />
      <Txt v="small" tone="muted">{`Mỗi worker cần ${WORK}s làm việc rồi mới ghi.`}</Txt>
      <Bars ttl={ttl} pause={pause} expired={result.w2Write !== null} now={last?.t ?? 0} />
      <Stats>
        <Node title="Dữ liệu trong storage" status={last?.data ?? 'trống'} tone={done && result.outcome !== 'ok' && result.outcome !== 'zombie-refused' ? 'red' : 'ink'} />
        <Node title="Token lớn nhất đã thấy" status={String(last?.maxToken ?? 0)} />
      </Stats>
      <Controls runner={runner} onReset={reset} />
      <Timeline items={shown.map((e) => ({ who: `Giây ${e.t}, ${e.who}`, text: e.text, bad: e.bad }))} empty="Chưa có worker nào chạy." />
      <Caption>{text}</Caption>
    </Panel>
  );
}
