import React from 'react';
import Svg, { Path } from 'react-native-svg';

const PATHS = {
  path: 'M4 20h4v-5h4v-5h4V5h4',
  cards: 'M4 8h12v12H4zM8 8V4h12v12h-4',
  flask: 'M9 3h6M10 3v6l-5 9.5A1.7 1.7 0 0 0 6.5 21h11a1.7 1.7 0 0 0 1.5-2.5L14 9V3M7.5 15h9',
  notebook: 'M6 3h13v18H6zM10 3v18M3.500 8H8M3.500 16H8M13 8h3M13 12h3',
  chart: 'M4 20h16M6 20v-6M11 20V9M16 20V5',
  search: 'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13zM15.500 15.500 21 21',
  check: 'M4 12.500 9.500 18 20 6.500',
  cross: 'M6 6l12 12M18 6 6 18',
  up: 'M12 19V5M6 11l6-6 6 6',
  down: 'M12 5v14M6 13l6 6 6-6',
  book: 'M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v14',
} as const;
export type IconName = keyof typeof PATHS;

/** Hình vẽ nét đơn. Chỉ để trang trí: nơi dùng luôn có chữ hoặc nhãn đi kèm. */
export function Icon({ name, color, size = 22, width = 1.8 }: { name: IconName; color: string; size?: number; width?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <Path d={PATHS[name]} stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
