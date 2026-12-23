import { Link, usePathname, type Href } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { isWeb, useKeys } from '@/lib/hooks';
import { font, radius, useTheme } from '@/theme';
import { focusRing } from '@/ui';
import { Icon, type IconName } from './Icon';
import { WIDE } from './Page';
import { Search } from './Search';
import { useCatalog } from './catalog';

const ITEMS: { href: Href; path: string; name: string; short: string; icon: IconName }[] = [
  { href: '/', path: '/', name: 'Lộ trình', short: 'Lộ trình', icon: 'path' },
  { href: '/on-tap', path: '/on-tap', name: 'Ôn tập', short: 'Ôn tập', icon: 'cards' },
  { href: '/phong-lab', path: '/phong-lab', name: 'Phòng lab', short: 'Lab', icon: 'flask' },
  { href: '/so-tay', path: '/so-tay', name: 'Sổ tay', short: 'Sổ tay', icon: 'notebook' },
  { href: '/tien-do', path: '/tien-do', name: 'Tiến độ', short: 'Tiến độ', icon: 'chart' },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const path = usePathname();
  const insets = useSafeAreaInsets();
  const [searching, setSearching] = useState(false);
  const wide = width >= WIDE;
  const inLesson = path.startsWith('/lesson/');
  const slim = inLesson || width < 1160;

  useKeys((e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      setSearching(true);
    }
  });
  // Vòng sáng quanh link và ô nhập khi đi bằng bàn phím.
  useEffect(() => {
    if (!isWeb) return;
    const id = 'santap-focus';
    const el = document.getElementById(id) ?? document.head.appendChild(Object.assign(document.createElement('style'), { id }));
    // Tắt chữ ghép của JetBrains Mono: người học phải thấy đúng "!=" và ":=" như khi gõ.
    el.textContent = `#root *,[popover] *{font-variant-ligatures:none}a:focus-visible,input:focus-visible,textarea:focus-visible{outline:3px solid ${c.mark};outline-offset:2px}a:not(:focus-visible),input:not(:focus-visible),textarea:not(:focus-visible){outline:none}`;
  }, [c]);

  return (
    <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column', backgroundColor: c.paper, paddingTop: isWeb ? 0 : insets.top }}>
      {wide ? <Side slim={slim} path={path} onSearch={() => setSearching(true)} /> : !inLesson ? <Top onSearch={() => setSearching(true)} /> : null}
      <View style={{ flex: 1, minWidth: 0, minHeight: 0 }}>{children}</View>
      {!wide && <Bottom path={path} pad={isWeb ? 0 : insets.bottom} />}
      {searching && <Search onClose={() => setSearching(false)} />}
    </View>
  );
}

const isOn = (item: (typeof ITEMS)[number], path: string) => path === item.path || (item.path === '/' && path.startsWith('/lesson/'));

function Brand({ slim }: { slim?: boolean }) {
  const { c } = useTheme();
  return (
    <Link href="/" aria-label="Sân Tập, về lộ trình" style={{ borderRadius: radius.control }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Court />
        {!slim && <Text style={{ fontFamily: font.bold, fontSize: 20, letterSpacing: -0.4, color: c.ink }}>Sân Tập</Text>}
      </View>
    </Link>
  );
}

/** Nửa sân nhìn từ trên xuống: vạch vàng là chỗ đang đứng. */
function Court() {
  const { c } = useTheme();
  return (
    <View style={{ width: 34, height: 26, borderWidth: 2, borderColor: c.court, backgroundColor: c.courtSoft }}>
      <View style={{ position: 'absolute', left: 14, top: 0, bottom: 0, width: 2, backgroundColor: c.court }} />
      <View style={{ position: 'absolute', left: 14, right: 0, top: 10, height: 3, backgroundColor: c.mark }} />
    </View>
  );
}

function Badge({ n }: { n: number }) {
  const { c } = useTheme();
  return (
    <View style={{ minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: c.ink }}>
      <Text style={{ fontFamily: font.medium, fontSize: 12.5, color: c.onInk }}>{n > 99 ? '99+' : n}</Text>
    </View>
  );
}

function Side({ slim, path, onSearch }: { slim: boolean; path: string; onSearch: () => void }) {
  const { c } = useTheme();
  const { catalog } = useCatalog();
  const due = catalog?.today.dueCount ?? 0;
  const row = { flexDirection: slim ? ('column' as const) : ('row' as const), alignItems: 'center' as const, gap: slim ? 3 : 12, minHeight: slim ? 58 : 46, justifyContent: slim ? ('center' as const) : ('flex-start' as const), paddingHorizontal: slim ? 4 : 12, borderRadius: radius.control };
  const text = (on: boolean) => ({ fontFamily: on ? font.medium : font.body, fontSize: slim ? 12.5 : 16, color: on ? c.ink : c.text });
  return (
    <View role="navigation" aria-label="Điều hướng chính" style={{ width: slim ? 84 : 208, backgroundColor: c.sheet, borderRightWidth: 1, borderColor: c.line, paddingHorizontal: slim ? 6 : 12, paddingVertical: 20, gap: 4 }}>
      <View style={{ paddingHorizontal: slim ? 0 : 10, paddingBottom: 18, alignItems: slim ? 'center' : 'flex-start' }}>
        <Brand slim={slim} />
      </View>
      {ITEMS.map((it) => {
        const on = isOn(it, path);
        const badge = it.path === '/on-tap' && due > 0;
        return (
          <Link key={it.path} href={it.href} asChild>
            <Pressable aria-current={on ? 'page' : undefined} aria-label={badge ? `${it.name}, ${due} thẻ đến hạn` : it.name} style={{ ...row, backgroundColor: on ? c.inkSoft : 'transparent' }}>
              <Icon name={it.icon} color={on ? c.ink : c.muted} />
              <Text style={text(on)}>{it.name}</Text>
              {badge && <View style={slim ? { position: 'absolute', top: 3, right: 6 } : { marginLeft: 'auto' }}><Badge n={due} /></View>}
            </Pressable>
          </Link>
        );
      })}
      <Pressable role="button" aria-label="Tìm bài, Ctrl+K" onPress={onSearch} style={(s) => [row, { marginTop: 'auto' }, focusRing(c.mark, (s as { focused?: boolean }).focused)]}>
        <Icon name="search" color={c.muted} />
        <Text style={text(false)}>Tìm bài</Text>
        {!slim && <Text style={{ marginLeft: 'auto', fontFamily: font.body, fontSize: 13, color: c.muted }}>Ctrl+K</Text>}
      </Pressable>
    </View>
  );
}

function Top({ onSearch }: { onSearch: () => void }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 54, paddingLeft: 16, paddingRight: 6, backgroundColor: c.sheet, borderBottomWidth: 1, borderColor: c.line }}>
      <Brand />
      <Pressable role="button" aria-label="Tìm bài" onPress={onSearch} style={(s) => [{ width: 46, height: 46, alignItems: 'center', justifyContent: 'center', borderRadius: radius.control }, focusRing(c.mark, (s as { focused?: boolean }).focused)]}>
        <Icon name="search" color={c.ink} size={24} />
      </Pressable>
    </View>
  );
}

function Bottom({ path, pad }: { path: string; pad: number }) {
  const { c } = useTheme();
  const { catalog } = useCatalog();
  const due = catalog?.today.dueCount ?? 0;
  return (
    <View role="navigation" aria-label="Điều hướng chính" style={{ flexDirection: 'row', backgroundColor: c.sheet, borderTopWidth: 1, borderColor: c.line, paddingBottom: pad }}>
      {ITEMS.map((it) => {
        const on = isOn(it, path);
        const badge = it.path === '/on-tap' && due > 0;
        return (
          <Link key={it.path} href={it.href} asChild>
            <Pressable aria-current={on ? 'page' : undefined} aria-label={badge ? `${it.name}, ${due} thẻ đến hạn` : it.name} style={{ flex: 1, minWidth: 0, height: 60, alignItems: 'center', justifyContent: 'center', gap: 3, borderTopWidth: 3, marginTop: -1, borderColor: on ? c.ink : 'transparent' }}>
              <Icon name={it.icon} color={on ? c.ink : c.muted} />
              <Text style={{ fontFamily: on ? font.medium : font.body, fontSize: 12.5, color: on ? c.ink : c.muted }}>{it.short}</Text>
              {badge && (
                <View style={{ position: 'absolute', top: 1, right: '14%' }}>
                  <Badge n={due} />
                </View>
              )}
            </Pressable>
          </Link>
        );
      })}
    </View>
  );
}
