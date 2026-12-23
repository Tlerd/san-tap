import React, { useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { font, radius, size, space, toneColors, useTheme, type Tone } from '../theme';

type TxtProps = {
  children: React.ReactNode;
  v?: 'hero' | 'title' | 'h2' | 'h3' | 'body' | 'small' | 'mono';
  tone?: Tone;
  strong?: boolean;
  center?: boolean;
  style?: StyleProp<TextStyle>;
  lines?: number;
  live?: boolean;
};

const TXT: Record<NonNullable<TxtProps['v']>, TextStyle> = {
  hero: { fontFamily: font.bold, fontSize: size.hero, lineHeight: 50, letterSpacing: -1 },
  title: { fontFamily: font.bold, fontSize: size.xxl, lineHeight: 41, letterSpacing: -0.6 },
  h2: { fontFamily: font.bold, fontSize: size.xl, lineHeight: 33, letterSpacing: -0.3 },
  h3: { fontFamily: font.medium, fontSize: size.lg, lineHeight: 28 },
  body: { fontFamily: font.body, fontSize: size.md, lineHeight: 28 },
  small: { fontFamily: font.body, fontSize: size.sm, lineHeight: 22 },
  mono: { fontFamily: font.mono, fontSize: 14, lineHeight: 22 },
};

export function Txt({ children, v = 'body', tone, strong, center, style, lines, live }: TxtProps) {
  const { c } = useTheme();
  const heading = v === 'hero' || v === 'title' ? 1 : v === 'h2' ? 2 : v === 'h3' ? 3 : undefined;
  return (
    <Text
      numberOfLines={lines}
      accessibilityRole={heading ? 'header' : undefined}
      aria-level={heading}
      accessibilityLiveRegion={live ? 'polite' : undefined}
      style={[
        TXT[v],
        { color: tone ? toneColors(c, tone).fg : c.text },
        tone === 'mark' && { color: c.markText },
        strong && { fontFamily: v === 'mono' ? font.monoBold : font.bold },
        center && { textAlign: 'center' },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

/** Markdown trong dòng: **đậm**, *nghiêng*, `code`, [chữ](url). */
export function Inline({ text, onLink }: { text: string; onLink?: (url: string) => void }) {
  const { c } = useTheme();
  const parts = text.split(/(`[^`]+`|\*\*.+?\*\*|\*[^*\s][^*]*\*|\[[^\]]+\]\([^)\s]+\))/g);
  return (
    <>
      {parts.map((p, i) => {
        if (!p) return null;
        if (p.length > 1 && p.startsWith('`') && p.endsWith('`'))
          return (
            <Text key={i} style={{ fontFamily: font.mono, fontSize: '0.9em' as unknown as number, backgroundColor: c.sunken, color: c.ink, ...(Platform.OS === 'web' ? { paddingHorizontal: 4, borderRadius: 3 } : { fontSize: 14.5 }) }}>
              {p.slice(1, -1)}
            </Text>
          );
        if (p.startsWith('**') && p.endsWith('**') && p.length > 4)
          return (
            <Text key={i} style={{ fontFamily: font.bold }}>
              <Inline text={p.slice(2, -2)} onLink={onLink} />
            </Text>
          );
        const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(p);
        if (link)
          return (
            <Text
              key={i}
              accessibilityRole="link"
              {...(Platform.OS === 'web' ? ({ href: link[2], hrefAttrs: { target: '_blank', rel: 'noopener noreferrer' } } as object) : { onPress: () => onLink?.(link[2]) })}
              style={{ color: c.ink, textDecorationLine: 'underline' }}
            >
              {link[1]}
            </Text>
          );
        if (p.startsWith('*') && p.endsWith('*') && p.length > 2)
          return (
            <Text key={i} style={{ fontStyle: 'italic' }}>
              {p.slice(1, -1)}
            </Text>
          );
        return <React.Fragment key={i}>{p}</React.Fragment>;
      })}
    </>
  );
}

type BtnProps = {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'quiet' | 'outline';
  tone?: 'ink' | 'court' | 'red';
  disabled?: boolean;
  small?: boolean;
  a11y?: string;
  style?: StyleProp<ViewStyle>;
};

export function Btn({ label, onPress, kind = 'outline', tone = 'ink', disabled, small, a11y, style }: BtnProps) {
  const { c } = useTheme();
  const color = c[tone];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={(s) => [
        {
          minHeight: small ? 36 : 44,
          paddingHorizontal: small ? 12 : 18,
          borderRadius: radius.control,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 1.5,
          borderColor: kind === 'quiet' ? 'transparent' : disabled ? c.line : color,
          backgroundColor: kind === 'primary' ? (disabled ? c.line : color) : 'transparent',
          opacity: s.pressed ? 0.75 : 1,
        },
        focusRing(c.mark, (s as { focused?: boolean }).focused),
        style,
      ]}
    >
      <Text style={{ fontFamily: font.medium, fontSize: small ? size.sm : 16, color: kind === 'primary' ? c.onInk : disabled ? c.muted : color }}>{label}</Text>
    </Pressable>
  );
}

export function focusRing(color: string, focused?: boolean): ViewStyle {
  if (!focused || Platform.OS !== 'web') return {};
  return { outlineColor: color, outlineStyle: 'solid', outlineWidth: 3, outlineOffset: 2 } as ViewStyle;
}

/** Tờ giấy: nền trắng, viền mảnh, không đổ bóng. */
export function Panel({ children, tone, style }: { children: React.ReactNode; tone?: Tone; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return (
    <View
      style={[
        { padding: space.lg, borderRadius: radius.sheet, borderWidth: 1, gap: space.md },
        tone ? { backgroundColor: toneColors(c, tone).bg, borderColor: 'transparent' } : { backgroundColor: c.sheet, borderColor: c.grid },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Row({ children, gap = space.sm, style, wrap = true }: { children: React.ReactNode; gap?: number; style?: StyleProp<ViewStyle>; wrap?: boolean }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap, flexWrap: wrap ? 'wrap' : 'nowrap' }, style]}>{children}</View>;
}

export function Chip({ label, tone = 'muted' }: { label: string; tone?: Tone }) {
  const { c } = useTheme();
  const t = toneColors(c, tone);
  return (
    <View style={{ backgroundColor: t.bg, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 }}>
      <Text style={{ color: t.fg, fontFamily: font.medium, fontSize: size.xs }}>{label}</Text>
    </View>
  );
}

export function Meter({ value, tone = 'court', height = 8, label }: { value: number; tone?: Tone; height?: number; label?: string }) {
  const { c } = useTheme();
  const v = Math.max(0, Math.min(1, value));
  const fill = tone === 'mark' ? c.mark : toneColors(c, tone).fg;
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(v * 100) }}
      style={{ height, borderRadius: height / 2, backgroundColor: c.sunken, overflow: 'hidden', flexGrow: 1, minWidth: 40 }}
    >
      <View style={{ width: `${v * 100}%`, height, backgroundColor: fill }} />
    </View>
  );
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  const { c } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, backgroundColor: c.sunken, padding: 4, borderRadius: radius.control + 2, alignSelf: 'flex-start' }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            aria-checked={on}
            onPress={() => onChange(o.value)}
            style={(s) => [{ minHeight: 36, paddingHorizontal: 12, justifyContent: 'center', borderRadius: radius.control, backgroundColor: on ? c.ink : 'transparent' }, focusRing(c.mark, (s as { focused?: boolean }).focused)]}
          >
            <Text style={{ fontFamily: on ? font.medium : font.body, fontSize: size.sm, color: on ? c.onInk : c.text }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      aria-checked={value}
      onPress={() => onChange(!value)}
      style={(s) => [{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 40, borderRadius: radius.control }, focusRing(c.mark, (s as { focused?: boolean }).focused)]}
    >
      <View style={{ width: 42, height: 24, borderRadius: 12, padding: 3, backgroundColor: value ? c.court : c.line, alignItems: value ? 'flex-end' : 'flex-start' }}>
        <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: c.sheet }} />
      </View>
      <Text style={{ fontFamily: font.body, fontSize: size.sm, color: c.text, flexShrink: 1 }}>{label}</Text>
    </Pressable>
  );
}

type SliderProps = { value: number; min: number; max: number; step?: number; onChange: (v: number) => void; label: string; format?: (v: number) => string };

export function Slider({ value, min, max, step = 1, onChange, label, format }: SliderProps) {
  const { c } = useTheme();
  const width = useRef(1);
  const [focused, setFocused] = useState(false);
  const clamp = (v: number) => {
    const s = Math.round((v - min) / step) * step + min;
    return Number(Math.max(min, Math.min(max, s)).toFixed(6));
  };
  const at = (x: number) => onChange(clamp(min + (x / width.current) * (max - min)));
  const pct = ((value - min) / (max - min)) * 100;
  const shown = format ? format(value) : String(value);
  const head = (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
      <Text style={{ fontFamily: font.body, fontSize: size.sm, color: c.muted, flexShrink: 1 }}>{label}</Text>
      <Text style={{ fontFamily: font.medium, fontSize: size.sm, color: c.text }}>{shown}</Text>
    </View>
  );
  if (Platform.OS === 'web')
    return (
      <View style={{ gap: 2, minWidth: 200, maxWidth: '100%', flexGrow: 1 }}>
        {head}
        {React.createElement('input', {
          type: 'range',
          min,
          max,
          step,
          value,
          'aria-label': label,
          'aria-valuetext': shown,
          onChange: (e: { target: { value: string } }) => onChange(clamp(Number(e.target.value))),
          style: { width: '100%', height: 28, margin: 0, accentColor: c.ink, cursor: 'pointer' },
        })}
      </View>
    );
  return (
    <View style={{ gap: 2, minWidth: 200, maxWidth: '100%', flexGrow: 1 }}>
      {head}
      <View
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ min, max, now: value, text: shown }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => onChange(clamp(value + (e.nativeEvent.actionName === 'increment' ? step : -step)))}
        onLayout={(e) => (width.current = e.nativeEvent.layout.width || 1)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={(e) => {
          setFocused(true);
          at(e.nativeEvent.locationX);
        }}
        onResponderMove={(e) => at(e.nativeEvent.locationX)}
        onResponderRelease={() => setFocused(false)}
        style={{ height: 32, justifyContent: 'center' }}
      >
        <View pointerEvents="none" style={{ height: 6, borderRadius: 3, backgroundColor: c.line }}>
          <View style={{ width: `${pct}%`, height: 6, borderRadius: 3, backgroundColor: c.ink }} />
        </View>
        <View pointerEvents="none" style={{ position: 'absolute', left: `${pct}%`, marginLeft: -11, width: 22, height: 22, borderRadius: 11, backgroundColor: c.ink, borderWidth: focused ? 3 : 0, borderColor: c.mark }} />
      </View>
    </View>
  );
}

/** Dòng chú thích sống dưới mỗi mô phỏng: nói điều vừa xảy ra và vì sao. */
export function Caption({ children, tone = 'mark' }: { children: React.ReactNode; tone?: Tone }) {
  const { c } = useTheme();
  const t = toneColors(c, tone);
  return (
    <View style={{ backgroundColor: t.bg, padding: space.md, borderRadius: radius.sheet, minHeight: 52, justifyContent: 'center' }}>
      <Text accessibilityLiveRegion="polite" style={{ fontFamily: font.body, fontSize: size.sm + 0.5, lineHeight: 23, color: tone === 'mark' ? c.markText : c.text }}>
        {children}
      </Text>
    </View>
  );
}

export const hairline = StyleSheet.hairlineWidth;
