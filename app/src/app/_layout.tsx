import { JetBrainsMono_400Regular } from '@expo-google-fonts/jetbrains-mono/400Regular';
import { JetBrainsMono_700Bold } from '@expo-google-fonts/jetbrains-mono/700Bold';
import { Lexend_300Light } from '@expo-google-fonts/lexend/300Light';
import { Lexend_400Regular } from '@expo-google-fonts/lexend/400Regular';
import { Lexend_500Medium } from '@expo-google-fonts/lexend/500Medium';
import { Lexend_600SemiBold } from '@expo-google-fonts/lexend/600SemiBold';
import { FontDisplay, useFonts } from 'expo-font';
import { Slot } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Shell } from '@/components/Shell';
import { CatalogProvider } from '@/components/catalog';
import { ThemeProvider, useTheme } from '@/theme';

if (typeof document !== 'undefined') {
  document.documentElement.lang = 'vi';
  // Chữ dự phòng có sẵn trong máy, dùng tới khi Lexend và JetBrains Mono tải xong.
  const local = (names: string[], fallback: string[]) => names.map((n) => `@font-face{font-family:"${n}";src:${fallback.map((f) => `local("${f}")`).join(',')}}`).join('');
  const style = document.createElement('style');
  style.textContent =
    local(['Lexend_300Light', 'Lexend_400Regular', 'Lexend_500Medium', 'Lexend_600SemiBold'], ['Segoe UI', 'Roboto', 'Helvetica Neue', 'Arial']) +
    local(['JetBrainsMono_400Regular', 'JetBrainsMono_700Bold'], ['Consolas', 'Menlo', 'DejaVu Sans Mono', 'Courier New']);
  document.head.prepend(style);
}

const swap = (uri: number) => ({ uri, display: FontDisplay.SWAP });

export default function RootLayout() {
  // Không chờ font: chữ hiện ngay bằng font dự phòng rồi đổi sau.
  useFonts({
    Lexend_300Light: swap(Lexend_300Light),
    Lexend_400Regular: swap(Lexend_400Regular),
    Lexend_500Medium: swap(Lexend_500Medium),
    Lexend_600SemiBold: swap(Lexend_600SemiBold),
    JetBrainsMono_400Regular: swap(JetBrainsMono_400Regular),
    JetBrainsMono_700Bold: swap(JetBrainsMono_700Bold),
  });
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <Bar />
        <CatalogProvider>
          <Shell>
            <Slot />
          </Shell>
        </CatalogProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function Bar() {
  const { dark } = useTheme();
  return <StatusBar style={dark ? 'light' : 'dark'} />;
}
