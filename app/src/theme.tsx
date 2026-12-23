import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Platform, useColorScheme } from 'react-native';

/**
 * Vở ô li: giấy nhạt có kẻ ô, mực tím của học trò, bút đỏ chấm bài, sân xanh khi làm đúng, vạch vàng cho chỗ đang đứng.
 */
const light = {
  paper: '#F5F8FC',
  sheet: '#FFFFFF',
  sunken: '#E9EFF7',
  grid: '#D3DEEB',
  line: '#B9C8DA',
  text: '#1D2136',
  muted: '#55607A',
  ink: '#46309C',
  inkSoft: '#E7E2F8',
  onInk: '#FFFFFF',
  court: '#0A7055',
  courtSoft: '#D8F0E6',
  mark: '#F4B81C',
  markSoft: '#FDF0C8',
  markText: '#6B4A00',
  red: '#BC2239',
  redSoft: '#FBE1E4',
  code: '#262244',
  codeText: '#EDEBFA',
};

const dark: typeof light = {
  paper: '#191B2E',
  sheet: '#22253C',
  sunken: '#14162A',
  grid: '#2B2F4B',
  line: '#434968',
  text: '#ECEEF8',
  muted: '#A8AFCB',
  ink: '#B7A6FF',
  inkSoft: '#353060',
  onInk: '#1A1534',
  court: '#5CD0A8',
  courtSoft: '#1D4339',
  mark: '#F6C544',
  markSoft: '#4A3D17',
  markText: '#FBE3A0',
  red: '#FF8A98',
  redSoft: '#50252F',
  code: '#11132A',
  codeText: '#EDEBFA',
};

export type Colors = typeof light;
export type Tone = 'ink' | 'court' | 'mark' | 'red' | 'muted';

export const font = {
  light: 'Lexend_300Light',
  body: 'Lexend_400Regular',
  medium: 'Lexend_500Medium',
  bold: 'Lexend_600SemiBold',
  mono: 'JetBrainsMono_400Regular',
  monoBold: 'JetBrainsMono_700Bold',
} as const;

export const size = { xs: 13, sm: 14.5, md: 16.5, lg: 19, xl: 24, xxl: 32, hero: 42 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 40 } as const;
export const radius = { control: 8, sheet: 4, pill: 999 } as const;
/** Bề rộng cột đọc: khoảng 70 ký tự. */
export const READING_WIDTH = 720;

export type Mode = 'light' | 'dark' | 'system';
type ThemeValue = { c: Colors; dark: boolean; mode: Mode; setMode: (m: Mode) => void };
const Ctx = createContext<ThemeValue>({ c: light, dark: false, mode: 'system', setMode: () => {} });

const KEY = 'santap.mode';
const readMode = (): Mode => {
  if (Platform.OS !== 'web' || typeof localStorage === 'undefined') return 'system';
  const v = localStorage.getItem(KEY);
  return v === 'light' || v === 'dark' ? v : 'system';
};

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const [mode, setModeState] = useState<Mode>(readMode);
  const isDark = mode === 'system' ? system === 'dark' : mode === 'dark';
  const value = useMemo<ThemeValue>(
    () => ({
      c: isDark ? dark : light,
      dark: isDark,
      mode,
      setMode: (m) => {
        setModeState(m);
        if (Platform.OS === 'web' && typeof localStorage !== 'undefined') localStorage.setItem(KEY, m);
      },
    }),
    [isDark, mode],
  );
  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
      document.body.style.backgroundColor = value.c.paper;
    }
  }, [isDark, value]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useTheme = () => useContext(Ctx);

export function toneColors(c: Colors, tone: Tone) {
  switch (tone) {
    case 'court':
      return { fg: c.court, bg: c.courtSoft };
    case 'mark':
      return { fg: c.markText, bg: c.markSoft };
    case 'red':
      return { fg: c.red, bg: c.redSoft };
    case 'muted':
      return { fg: c.muted, bg: c.sunken };
    default:
      return { fg: c.ink, bg: c.inkSoft };
  }
}

/** True khi người học bật "giảm chuyển động" trong hệ điều hành. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof matchMedia === 'undefined') return;
    const q = matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setReduced(q.matches);
    on();
    q.addEventListener('change', on);
    return () => q.removeEventListener('change', on);
  }, []);
  return reduced;
}
