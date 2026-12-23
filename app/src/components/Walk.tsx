import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { isWeb, useWidth } from '@/lib/hooks';
import type { BlockOf } from '@/lib/types';
import { useTheme } from '@/theme';
import { Btn, Inline, Row, Txt, focusRing } from '@/ui';
import { CodeBlock } from './CodeBlock';

export function Walk({ block }: { block: BlockOf<'walk'> }) {
  const { c } = useTheme();
  const [w, onLayout] = useWidth();
  const [at, setAt] = useState(0);
  const n = block.steps.length;
  const step = block.steps[at];
  const go = (d: number) => setAt((i) => Math.max(0, Math.min(n - 1, i + d)));
  const side = w >= 760;
  const keys = {
    onKeyDown: (e: { nativeEvent: { key: string }; preventDefault: () => void }) => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.nativeEvent.key];
      if (!d) return;
      e.preventDefault();
      go(d);
    },
  };
  return (
    <View onLayout={onLayout} style={{ flexDirection: side ? 'row' : 'column', gap: side ? 24 : 14 }}>
      <Pressable
        tabIndex={0}
        role="group"
        aria-label="Code được giải thích từng bước. Dùng phím mũi tên để đổi bước."
        {...(keys as object)}
        style={(s) => [{ flex: side ? 1.7 : undefined, minWidth: 0, borderRadius: 4, ...(isWeb ? ({ cursor: 'auto', userSelect: 'text' } as object) : null) }, focusRing(c.mark, (s as { focused?: boolean }).focused)]}
      >
        <CodeBlock text={block.text} lang={block.lang} title={block.title} numbers from={step?.from} to={step?.to} />
      </Pressable>
      {step && (
        <View style={{ flex: side ? 1 : undefined, gap: 12 }}>
          <View style={{ borderTopWidth: 4, borderColor: c.mark, paddingTop: 12, gap: 6, minHeight: side ? 170 : 130 }}>
            <Txt v="small" tone="muted">
              Bước {at + 1} trên {n}, {step.from === step.to ? `dòng ${step.from}` : `dòng ${step.from} tới ${step.to}`}
            </Txt>
            <Txt live>
              <Inline text={step.text} />
            </Txt>
          </View>
          <Row>
            <Btn small label="Bước trước" disabled={at === 0} onPress={() => go(-1)} />
            <Btn small label="Bước sau" disabled={at === n - 1} onPress={() => go(1)} />
          </Row>
          {isWeb && side ? (
            <Txt v="small" tone="muted">
              Bấm vào code rồi dùng phím mũi tên để đi nhanh hơn.
            </Txt>
          ) : null}
        </View>
      )}
    </View>
  );
}
