import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { font, radius, size, useTheme } from '@/theme';
import { Inline, focusRing } from '@/ui';
import { Icon } from './Icon';

type Props = {
  label: string;
  options: { text: string; /** có sau khi chấm */ correct?: boolean }[];
  selected: ReadonlySet<number>;
  multi?: boolean;
  revealed?: boolean;
  onToggle: (i: number) => void;
};

/** Danh sách phương án. Sau khi chấm: khung xanh cho đáp án đúng, bút đỏ cho chỗ chọn sai. */
export function Choices({ label, options, selected, multi, revealed, onToggle }: Props) {
  const { c } = useTheme();
  return (
    <View role={multi ? 'group' : 'radiogroup'} aria-label={label} style={{ gap: 8 }}>
      {options.map((o, i) => {
        const on = selected.has(i);
        const right = revealed && o.correct;
        const wrong = revealed && on && !o.correct;
        const edge = right ? c.court : wrong ? c.red : on ? c.ink : c.line;
        const note = right ? (on ? 'Bạn chọn đúng' : 'Đáp án đúng') : wrong ? 'Bạn chọn, chưa đúng' : '';
        return (
          <Pressable
            key={i}
            role={multi ? 'checkbox' : 'radio'}
            aria-checked={on}
            aria-disabled={revealed}
            disabled={revealed}
            onPress={() => onToggle(i)}
            style={(s) => [
              { flexDirection: 'row', gap: 12, alignItems: 'flex-start', paddingVertical: 11, paddingHorizontal: 14, minHeight: 48, borderWidth: 1.5, borderRadius: radius.control, borderColor: edge, backgroundColor: right ? c.courtSoft : wrong ? c.redSoft : on ? c.inkSoft : c.sheet },
              focusRing(c.mark, (s as { focused?: boolean }).focused),
            ]}
          >
            <View style={{ width: 22, height: 22, marginTop: 2, borderRadius: multi ? 4 : 11, borderWidth: 1.5, borderColor: edge, alignItems: 'center', justifyContent: 'center', backgroundColor: on && !revealed ? c.ink : 'transparent' }}>
              {right ? <Icon name="check" size={15} width={3} color={c.court} /> : wrong ? <Icon name="cross" size={14} width={3} color={c.red} /> : on ? <Icon name="check" size={14} width={3} color={revealed ? c.ink : c.onInk} /> : null}
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontFamily: font.body, fontSize: 16, lineHeight: 26, color: c.text }}>
                <Inline text={o.text} />
              </Text>
              {note ? <Text style={{ fontFamily: font.medium, fontSize: size.sm, color: right ? c.court : c.red }}>{note}</Text> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
