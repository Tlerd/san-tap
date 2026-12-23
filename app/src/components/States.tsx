import { router } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { ApiError } from '@/lib/api';
import { messageOf, type SaveStatus } from '@/lib/hooks';
import { font, useTheme } from '@/theme';
import { Btn, Panel, Row, Txt } from '@/ui';

export const START_COMMAND = 'cd D:/200_study\nnode scripts/start.mjs';

export function Loading({ label }: { label: string }) {
  const { c } = useTheme();
  return (
    <Row gap={12} style={{ paddingVertical: 24 }}>
      <ActivityIndicator color={c.ink} />
      <Txt tone="muted" live>
        {label}
      </Txt>
    </Row>
  );
}

export function LoadError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const { c } = useTheme();
  if (error instanceof ApiError && error.offline)
    return (
      <Panel style={{ borderColor: c.line, maxWidth: 640 }}>
        <Txt v="h2">Không kết nối được máy chủ</Txt>
        <Txt>Bài học và tiến độ nằm ở máy chủ trên máy bạn. Mở một cửa sổ dòng lệnh và chạy:</Txt>
        <View style={{ backgroundColor: c.code, borderRadius: 4, padding: 14 }}>
          <Text selectable style={{ fontFamily: font.mono, fontSize: 14, lineHeight: 23, color: c.codeText }}>
            {START_COMMAND}
          </Text>
        </View>
        <Txt>Khi thấy dòng "Sân Tập: http://localhost:8088", hãy thử lại.</Txt>
        <Btn label="Thử kết nối lại" kind="primary" onPress={onRetry} style={{ alignSelf: 'flex-start' }} />
      </Panel>
    );
  return (
    <Panel style={{ borderColor: c.line, maxWidth: 640 }}>
      <Txt v="h2">Chưa mở được trang này</Txt>
      <Txt>{messageOf(error)}</Txt>
      <Row>
        {error instanceof ApiError && error.status === 404 ? <Btn kind="primary" label="Về lộ trình" onPress={() => router.navigate('/')} /> : <Btn label="Tải lại" onPress={onRetry} />}
      </Row>
    </Panel>
  );
}

/** Lời phê bút đỏ cho một việc vừa hỏng, đứng cạnh nút đã bấm. */
export function InlineError({ children }: { children: React.ReactNode }) {
  return (
    <Txt v="small" tone="red" live>
      {children}
    </Txt>
  );
}

export function SaveNote({ status, what }: { status: SaveStatus; what: string }) {
  const text = { idle: '', saving: 'Đang lưu...', saved: `Đã lưu ${what}`, error: `Chưa lưu được ${what}. Trang sẽ tự thử lại, đừng đóng vội.` }[status];
  return (
    <Txt v="small" tone={status === 'error' ? 'red' : 'muted'} live>
      {text}
    </Txt>
  );
}

export class Boundary extends React.Component<{ children: React.ReactNode; what: string }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <Panel tone="red">
        <Txt>
          {this.props.what} bị lỗi: {this.state.error.message}
        </Txt>
        <Btn small tone="red" label="Mở lại" onPress={() => this.setState({ error: null })} style={{ alignSelf: 'flex-start' }} />
      </Panel>
    );
  }
}
