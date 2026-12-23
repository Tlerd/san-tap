import React from 'react';
import { Pressable, View } from 'react-native';
import { space } from '../theme';
import { Txt } from '../ui';
import { textOf } from './content';
import { Fallback } from './Fallback';
import type { SceneProps } from './types';

export { SCENES } from './content';

/** Native chưa vẽ 3D: hiện các bước và bộ phận bằng chữ. */
export const Scene3D: React.ComponentType<SceneProps> = ({ id, props, onNavigate }) => {
  if (id === 'tower') {
    const tracks = (props?.tracks as { id: string; title: string; pct?: number }[] | undefined) ?? textOf('tower')!.parts.map((p) => ({ id: p.id, title: p.name }));
    return (
      <View style={{ gap: space.xs }}>
        {tracks.map((t, i) => (
          <Pressable key={t.id} accessibilityRole="button" onPress={() => onNavigate?.(t.id)} style={{ minHeight: 44, justifyContent: 'center' }}>
            <Txt>{`Tầng ${i + 1}. ${t.title}`}</Txt>
          </Pressable>
        ))}
      </View>
    );
  }
  return <Fallback id={id} />;
};
