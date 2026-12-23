import { Link, router } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { SearchField } from '@/components/Field';
import { Page } from '@/components/Page';
import { LoadError, Loading } from '@/components/States';
import { api } from '@/lib/api';
import { useLoad } from '@/lib/hooks';
import { matches } from '@/lib/text';
import { font, useTheme } from '@/theme';
import { Btn, Txt } from '@/ui';

const day = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('vi-VN', { day: 'numeric', month: 'long', year: 'numeric' });
};

export function NotesScreen() {
  const { c } = useTheme();
  const { data, error, reload } = useLoad(api.notes, 'notes');
  const [q, setQ] = useState('');
  const notes = data?.notes.filter((n) => n.text.trim()) ?? [];
  const shown = notes.filter((n) => matches(q, n.title, n.text));
  return (
    <Page title="Sổ tay" width={800}>
      <View style={{ gap: 8 }}>
        <Txt v="title">Sổ tay</Txt>
        <Txt>Những gì bạn đã giải thích bằng lời của mình.</Txt>
      </View>
      {!data ? (
        error ? (
          <LoadError error={error} onRetry={reload} />
        ) : (
          <Loading label="Đang mở sổ tay..." />
        )
      ) : !notes.length ? (
        <View style={{ gap: 16, alignItems: 'flex-start' }}>
          <Txt>Sổ còn trống. Ở phần cuối của mỗi bài, bạn viết lại bài đó cho một người bạn chưa biết gì. Lời giải thích ấy sẽ nằm ở đây.</Txt>
          <Btn kind="primary" label="Về lộ trình" onPress={() => router.navigate('/')} />
        </View>
      ) : (
        <>
          <SearchField label="Tìm trong sổ tay" placeholder="Tìm trong sổ tay" value={q} onChange={setQ} />
          {!shown.length && <Txt>Không có trang nào khớp "{q}". Thử một từ ngắn hơn.</Txt>}
          {shown.map((n) => (
            <View key={n.lessonId} style={{ gap: 6, paddingTop: 20, borderTopWidth: 1, borderColor: c.grid }}>
              <Link href={{ pathname: '/lesson/[id]', params: { id: n.lessonId, chang: 'giai-thich' } }} style={{ fontFamily: font.medium, fontSize: 19, lineHeight: 28, color: c.ink, textDecorationLine: 'underline' }}>
                {n.title}
              </Link>
              <Txt v="small" tone="muted">
                Sửa lần cuối {day(n.updatedAt)}
              </Txt>
              <Txt style={{ maxWidth: 720 }}>{n.text}</Txt>
            </View>
          ))}
        </>
      )}
    </Page>
  );
}
