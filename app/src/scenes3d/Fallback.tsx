import React from 'react';
import { View } from 'react-native';
import { space } from '../theme';
import { Inline, Panel, Txt } from '../ui';
import { textOf } from './content';

/** Bản chữ của cảnh, dùng trên native và khi trình duyệt không có WebGL. */
export function Fallback({ id, note }: { id: string; note?: string }) {
  const t = textOf(id);
  if (!t) return null;
  return (
    <Panel>
      <Txt v="h3">{t.title}</Txt>
      {note ? <Txt v="small" tone="muted">{note}</Txt> : null}
      {t.steps.map((s, i) => (
        <View key={i} style={{ gap: 2 }}>
          <Txt strong>{`${i + 1}. ${s.title}`}</Txt>
          <Txt v="small"><Inline text={s.text} /></Txt>
        </View>
      ))}
      <View style={{ gap: space.sm }}>
        {t.steps.length ? <Txt strong>Các bộ phận</Txt> : null}
        {t.parts.map((p) => (
          <Txt key={p.id} v="small">
            <Inline text={`**${p.name}.** ${p.does} ${p.fact}`} />
          </Txt>
        ))}
      </View>
    </Panel>
  );
}
