import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { highlight, type Token, type TokenKind } from '@/lib/highlight';
import { isWeb } from '@/lib/hooks';
import { focusRing } from '@/ui';
import { font, radius, useTheme } from '@/theme';

/** Màu trên nền code tối, dùng chung cho cả hai giao diện và cho editor. */
export const SYNTAX: Record<TokenKind, string> = {
  plain: '#EDEBFA',
  comment: '#A9A5C9',
  string: '#8EDDBB',
  number: '#F6C544',
  keyword: '#C6B5FF',
  type: '#8FCBFF',
  fn: '#FFD9A0',
  key: '#8FCBFF',
};
export const CODE_SIZE = 13.5;
export const CODE_LINE = 23;

export function CodeLine({ tokens, wrap }: { tokens: Token[]; wrap?: boolean }) {
  return (
    <Text style={{ fontFamily: font.mono, fontSize: CODE_SIZE, lineHeight: CODE_LINE, color: SYNTAX.plain, ...(isWeb ? ({ whiteSpace: wrap ? 'pre-wrap' : 'pre', tabSize: 4 } as object) : null) }}>
      {tokens.length ? tokens.map((t, i) => (t.k === 'plain' ? t.s : <Text key={i} style={{ color: SYNTAX[t.k] }}>{t.s}</Text>)) : ' '}
    </Text>
  );
}

export function CopyButton({ text }: { text: string }) {
  const { c } = useTheme();
  const [done, setDone] = useState<'' | 'ok' | 'fail'>('');
  if (!isWeb) return null;
  const label = done === 'ok' ? 'Đã chép' : done === 'fail' ? 'Hãy bôi đen rồi chép tay' : 'Chép code';
  return (
    <Pressable
      role="button"
      onPress={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone('ok');
        } catch {
          setDone('fail');
        }
        setTimeout(() => setDone(''), 2000);
      }}
      style={(s) => [{ minHeight: 36, justifyContent: 'center', paddingHorizontal: 10, borderRadius: radius.control }, focusRing(c.mark, (s as { focused?: boolean }).focused)]}
    >
      <Text accessibilityLiveRegion="polite" style={{ fontFamily: font.medium, fontSize: 13, color: c.codeText }}>
        {label}
      </Text>
    </Pressable>
  );
}

type Props = { text: string; lang: string; title?: string; numbers?: boolean; from?: number; to?: number; copy?: boolean };

/** Khối code nền tối. `from` và `to` tô các dòng đang được giải thích. */
export function CodeBlock({ text, lang, title, numbers, from = 0, to = 0, copy = true }: Props) {
  const { c } = useTheme();
  const clean = text.replace(/\n+$/, '');
  const lines = useMemo(() => highlight(clean, lang), [clean, lang]);
  const gutter = 14 + String(lines.length).length * 9;
  return (
    <View style={{ backgroundColor: c.code, borderRadius: radius.sheet, overflow: 'hidden' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 14, paddingRight: 4, minHeight: 40, borderBottomWidth: 1, borderColor: 'rgba(237,235,250,0.16)' }}>
        <Text numberOfLines={1} style={{ fontFamily: font.medium, fontSize: 13.5, color: c.codeText, flexShrink: 1 }}>
          {title || NAMES[lang.toLowerCase()] || lang || 'Văn bản'}
        </Text>
        {copy && <CopyButton text={clean} />}
      </View>
      <ScrollView horizontal contentContainerStyle={{ minWidth: '100%', paddingVertical: 10 }}>
        <View style={{ minWidth: '100%' }}>
          {lines.map((l, i) => {
            const on = i + 1 >= from && i + 1 <= to;
            return (
              <View key={i} style={{ flexDirection: 'row', paddingRight: 16, backgroundColor: on ? 'rgba(244,184,28,0.22)' : 'transparent', borderLeftWidth: 4, borderColor: on ? c.mark : 'transparent' }}>
                {numbers ? (
                  <Text aria-hidden style={{ width: gutter, textAlign: 'right', fontFamily: font.mono, fontSize: 12.5, lineHeight: CODE_LINE, color: on ? c.mark : SYNTAX.comment, marginRight: 14, ...(isWeb ? ({ userSelect: 'none' } as object) : null) }}>
                    {i + 1}
                  </Text>
                ) : (
                  <View style={{ width: 10 }} />
                )}
                <CodeLine tokens={l} />
              </View>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const NAMES: Record<string, string> = { go: 'Go', sql: 'SQL', ts: 'TypeScript', typescript: 'TypeScript', js: 'JavaScript', javascript: 'JavaScript', yaml: 'YAML', yml: 'YAML', dockerfile: 'Dockerfile', bash: 'Dòng lệnh', sh: 'Dòng lệnh', json: 'JSON', html: 'HTML', css: 'CSS', nginx: 'Nginx', ini: 'File cấu hình', hcl: 'Terraform (HCL)', text: 'Văn bản', txt: 'Văn bản' };
