import React from 'react';
import { Pressable, View } from 'react-native';
import { space, useTheme } from '../theme';
import { Inline, Panel, Txt, focusRing } from '../ui';
import { textOf } from './content';
import type { SceneProps } from './types';

/** Bản chữ của cảnh, dùng trên native và khi trình duyệt không có WebGL. */
export function Fallback({ id, note, props, onNavigate }: SceneProps & { note?: string }) {
  const { c } = useTheme();
  const t = textOf(id);
  if (!t) return null;
  if (id === 'tower') {
    const tracks = (props?.tracks as { id: string; title: string }[] | undefined) ?? t.parts.map((p) => ({ id: p.id, title: p.name }));
    return (
      <Panel>
        {note ? <Txt v="small" tone="muted">{note}</Txt> : null}
        {tracks.map((x, i) => (
          <Pressable key={x.id} accessibilityRole="button" onPress={() => onNavigate?.(x.id)} style={(s) => [{ minHeight: 44, justifyContent: 'center' }, focusRing(c.mark, (s as { focused?: boolean }).focused)]}>
            <Txt>{`Tầng ${i + 1}. ${x.title}`}</Txt>
          </Pressable>
        ))}
      </Panel>
    );
  }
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
