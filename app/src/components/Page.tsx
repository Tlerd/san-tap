import React from 'react';
import { ScrollView, View, useWindowDimensions, type ViewStyle } from 'react-native';
import { useTitle } from '@/lib/hooks';
import { useTheme, type Colors } from '@/theme';

/** Từ bề rộng này trở lên, thanh điều hướng nằm bên trái. */
export const WIDE = 900;
export const useWide = () => useWindowDimensions().width >= WIDE;

/** Lưới vở ô li. Chỉ có trên web, bản native dùng nền giấy trơn. */
export const gridPaper = (c: Colors) =>
  ({
    backgroundColor: c.paper,
    backgroundImage: `linear-gradient(${c.grid} 1px, transparent 1px), linear-gradient(90deg, ${c.grid} 1px, transparent 1px)`,
    backgroundSize: '24px 24px',
    backgroundPosition: 'center top',
  }) as unknown as ViewStyle;

type Props = { title: string; width?: number; bare?: boolean; children: React.ReactNode };

/** Một trang cuộn riêng: lề là giấy kẻ ô, giữa là tờ giấy trơn để đọc. `bare` để trang tự xếp trên giấy kẻ ô. */
export function Page({ title, width = 880, bare, children }: Props) {
  const { c } = useTheme();
  const wide = useWide();
  useTitle(title);
  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.paper }} contentContainerStyle={[{ flexGrow: 1, alignItems: 'center' }, gridPaper(c)]}>
      <View
        role="main"
        style={[
          { width: '100%', maxWidth: width, flexGrow: 1, gap: 24, paddingHorizontal: wide ? 40 : 16, paddingTop: wide ? 36 : 20, paddingBottom: 72 },
          !bare && { backgroundColor: c.sheet },
          !bare && wide && { borderLeftWidth: 1, borderRightWidth: 1, borderColor: c.line },
        ]}
      >
        {children}
      </View>
    </ScrollView>
  );
}
