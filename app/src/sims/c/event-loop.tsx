import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { font, radius, space, useTheme } from '../../theme';
import { Btn, Caption, Panel, Row, Segmented, Txt } from '../../ui';
import { Controls, Node, useCursor } from '../b/kit';
import { SNIPPETS, run } from './event-loop.logic.ts';

export function EventLoop() {
  const { c } = useTheme();
  const [id, setId] = useState(SNIPPETS[0].id);
  const [guess, setGuess] = useState<string[]>([]);
  const snippet = SNIPPETS.find((s) => s.id === id)!;
  const frames = useMemo(() => run(snippet), [snippet]);
  const { at, runner, reset } = useCursor(frames.length, id, 1200);
  const frame = at ? frames[at - 1] : null;
  const real = frames[frames.length - 1].out;
  const done = at >= frames.length;
  const right = done && guess.join() === real.join();
  const left = [...real].sort().filter((x) => !guess.includes(x));

  return (
    <Panel>
      <Segmented
        label="Đoạn code"
        value={id}
        onChange={(v) => {
          setId(v);
          setGuess([]);
        }}
        options={SNIPPETS.map((s) => ({ value: s.id, label: s.label }))}
      />
      <View style={{ backgroundColor: c.code, borderRadius: radius.control, padding: space.sm }}>
        {snippet.code.map((line, i) => (
          <Txt key={i} v="mono" style={{ color: c.codeText, fontSize: 12.5, fontFamily: frame?.line === i ? font.monoBold : font.mono }}>
            {`${frame?.line === i ? '▶' : ' '} ${line}`}
          </Txt>
        ))}
      </View>
      <Txt v="small" strong>{`Đoán thứ tự in trước khi chạy: ${guess.length ? guess.join(', ') : '(bấm lần lượt)'}`}</Txt>
      <Row>
        {left.map((x) => (
          <Btn key={x} small label={`Đoán ${x}`} disabled={at > 0} onPress={() => setGuess((g) => [...g, x])} />
        ))}
        <Btn small kind="quiet" label="Xóa đoán" disabled={!guess.length} onPress={() => setGuess([])} />
      </Row>
      <Controls runner={runner} onReset={reset} />
      <Row style={{ alignItems: 'stretch' }}>
        <Node title="Call stack (trên cùng đang chạy)" status={frame?.stack.length ? [...frame.stack].reverse().join(' ← ') : 'trống'} tone={frame?.stack.length ? 'ink' : 'muted'} />
        <Node title="Hàng microtask" status={frame?.micro.length ? frame.micro.join(' | ') : 'trống'} tone={frame?.micro.length ? 'court' : 'muted'} />
        <Node title="Hàng task" status={frame?.task.length ? frame.task.join(' | ') : 'trống'} tone={frame?.task.length ? 'mark' : 'muted'} />
        <Node title="Màn hình" status={frame?.screen ?? 'rảnh'} tone={frame?.screen === 'đứng hình' ? 'red' : 'muted'} />
      </Row>
      <Txt v="mono">{`Console: ${frame?.out.join(' ') || '(chưa có gì)'}`}</Txt>
      <Caption tone={done && guess.length ? (right ? 'court' : 'red') : 'mark'}>
        {frame ? `${frame.text}${done && guess.length ? ` Bạn đoán ${guess.join(', ')}: ${right ? '✓ đúng.' : '✗ chưa đúng.'}` : ''}` : 'Đoán thứ tự, rồi bấm Bước để xem từng việc đi qua stack và hàng đợi.'}
      </Caption>
      <Txt v="small" tone="muted">Đơn giản hóa: một hàng task duy nhất (trình duyệt thật có vài hàng), thời gian hẹn đều là 0 ms, và trình duyệt không nhất thiết vẽ sau mọi task.</Txt>
    </Panel>
  );
}
