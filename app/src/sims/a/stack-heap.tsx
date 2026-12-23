import React, { useState } from 'react';
import { View } from 'react-native';
import { Caption, Panel, Segmented, Txt } from '../../ui';
import { font, useTheme } from '../../theme';
import { Transport, useRun } from './kit';
import { program, steps, type Mode } from './stack-heap.logic';

export default function StackHeap() {
  const { c } = useTheme();
  const [mode, setMode] = useState<Mode>('value');
  const all = steps(mode);
  const run = useRun(all.length, mode, 1500);
  const s = all[run.i];
  const box = (key: string, border: string, children: React.ReactNode, dashed?: boolean) => (
    <View key={key} style={{ borderWidth: 1.5, borderColor: border, borderStyle: dashed ? 'dashed' : 'solid', borderRadius: 4, padding: 8, gap: 2 }}>
      {children}
    </View>
  );
  return (
    <View style={{ gap: 12 }}>
      <Segmented label="newBooking trả về gì" value={mode} onChange={setMode} options={[{ value: 'value', label: 'Trả về giá trị' }, { value: 'pointer', label: 'Trả về con trỏ' }]} />
      <View style={{ backgroundColor: c.code, padding: 8, borderRadius: 4 }}>
        {program(mode).map((line, i) => (
          <Txt key={i} v="mono" style={{ color: i === s.line ? '#1D2136' : c.codeText, backgroundColor: i === s.line ? c.mark : 'transparent', fontSize: 12, lineHeight: 19 }}>
            {(i === s.line ? '▶ ' : '  ') + line}
          </Txt>
        ))}
      </View>
      <Transport run={run} />
      <Caption>{s.note}</Caption>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        <Panel style={{ flexGrow: 1, flexBasis: 200 }}>
          <Txt strong>Stack (đỉnh ở trên)</Txt>
          {[...s.frames].reverse().map((f) =>
            box(
              f.fn,
              c.ink,
              <>
                <Txt v="small" strong>
                  {f.fn}()
                </Txt>
                {f.vars.map((v) => (
                  <Txt key={v.name} v="mono" style={{ fontSize: 12.5 }}>
                    {v.name} = {v.value}
                  </Txt>
                ))}
              </>,
            ),
          )}
        </Panel>
        <Panel style={{ flexGrow: 1, flexBasis: 200 }}>
          <Txt strong>Heap</Txt>
          {s.heap.length === 0 && (
            <Txt v="small" tone="muted">
              (trống)
            </Txt>
          )}
          {s.heap.map((h) =>
            box(
              h.id,
              h.state === 'freed' ? c.red : h.state === 'live' ? c.court : c.line,
              <>
                <Txt v="small" style={{ fontFamily: font.medium }}>
                  {h.id}
                  {h.state === 'live' ? ' ✓ còn dùng' : h.state === 'freed' ? ' ✗ thu hồi' : ''}
                </Txt>
                <Txt v="mono" style={{ fontSize: 12.5 }}>
                  {h.content}
                </Txt>
              </>,
              h.state === 'freed',
            ),
          )}
        </Panel>
      </View>
      <Txt v="small" tone="muted">
        Mô hình đơn giản, giả sử compiler không inline newBooking. Compiler thật quyết định bằng escape analysis: go build -gcflags=-m.
      </Txt>
    </View>
  );
}
