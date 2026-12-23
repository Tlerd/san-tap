import { router } from 'expo-router';
import React from 'react';
import { Page } from '@/components/Page';
import { Btn, Txt } from '@/ui';

export default function NotFound() {
  return (
    <Page title="Không có trang này" width={760}>
      <Txt v="title">Không có trang này</Txt>
      <Txt>Đường dẫn có thể gõ nhầm, hoặc bài đã đổi tên. Hãy tìm bài trong lộ trình.</Txt>
      <Btn kind="primary" label="Về lộ trình" onPress={() => router.navigate('/')} style={{ alignSelf: 'flex-start' }} />
    </Page>
  );
}
