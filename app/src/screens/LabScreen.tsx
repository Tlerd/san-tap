import { Link, router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import { Demo } from '@/components/Demo';
import { SearchField } from '@/components/Field';
import { Page } from '@/components/Page';
import { LoadError, Loading } from '@/components/States';
import { useCatalog } from '@/components/catalog';
import { useScenes, useSims } from '@/components/registry';
import { matches } from '@/lib/text';
import type { LessonRef } from '@/lib/types';
import { font, radius, useTheme } from '@/theme';
import { Btn, Chip, Txt, focusRing } from '@/ui';

type Item = { kind: 'sim' | 'scene'; id: string; title: string; hint: string; group: string; lessons: LessonRef[] };

export function LabScreen() {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const two = width >= 1160;
  const { mo } = useLocalSearchParams<{ mo?: string }>();
  const { catalog, error, reload } = useCatalog();
  const sims = useSims();
  const scenes = useScenes();
  const [q, setQ] = useState('');

  const items = useMemo<Item[]>(() => {
    const tracks = catalog?.tracks ?? [];
    const defs = [
      ...(scenes.value?.list ?? []).filter((s) => s.id !== 'tower').map((s) => ({ ...s, kind: 'scene' as const })),
      ...(sims.value ?? []).map((s) => ({ id: s.id, title: s.title, hint: s.hint, kind: 'sim' as const })),
    ];
    const found = defs.map((d) => {
      const uses = (l: LessonRef) => (d.kind === 'sim' ? l.sims : l.scenes).includes(d.id);
      return { ...d, group: tracks.find((t) => t.lessons.some(uses))?.title ?? 'Khác', lessons: tracks.flatMap((t) => t.lessons.filter(uses)) };
    });
    const rank = new Map(tracks.map((t, i) => [t.title, i]));
    return found.sort((a, b) => (rank.get(a.group) ?? 99) - (rank.get(b.group) ?? 99));
  }, [catalog, sims.value, scenes.value]);

  const shown = items.filter((i) => matches(q, i.title, i.hint, i.group, ...i.lessons.map((l) => l.title)));
  const groups = [...new Set(shown.map((i) => i.group))];
  const open = items.find((i) => `${i.kind}-${i.id}` === mo) ?? (two ? shown[0] : undefined);
  const show = (i?: Item) => router.setParams({ mo: i ? `${i.kind}-${i.id}` : undefined });
  const waiting = !sims.error && !scenes.error && (!sims.value || !scenes.value);

  const list = (
    <View style={{ gap: 18 }}>
      <SearchField label="Tìm mô phỏng" placeholder="Tìm: khóa, cache, deadlock..." value={q} onChange={setQ} />
      {waiting && <Loading label="Đang tải các mô phỏng..." />}
      {(sims.error || scenes.error) && (
        <View style={{ gap: 8, alignItems: 'flex-start' }}>
          <Txt tone="red">Chưa tải được hết. Hãy kiểm tra máy chủ còn chạy không.</Txt>
          <Btn
            small
            label="Tải lại"
            onPress={() => {
              sims.retry();
              scenes.retry();
            }}
          />
        </View>
      )}
      {!waiting && !shown.length && <Txt>{q ? `Không có mô phỏng nào khớp "${q}". Thử một từ ngắn hơn.` : 'Chưa có mô phỏng nào.'}</Txt>}
      {groups.map((g) => (
        <View key={g} style={{ gap: 4 }}>
          <Txt v="h3" style={{ marginBottom: 4 }}>
            {g}
          </Txt>
          {shown
            .filter((i) => i.group === g)
            .map((i) => {
              const on = two && open === i;
              return (
                <Pressable
                  key={i.kind + i.id}
                  role="button"
                  aria-pressed={on}
                  onPress={() => show(i)}
                  style={(s) => [
                    { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, paddingVertical: 8, paddingHorizontal: 10, marginHorizontal: -10, borderRadius: radius.control, backgroundColor: on ? c.inkSoft : (s as { hovered?: boolean }).hovered ? c.sunken : 'transparent' },
                    focusRing(c.mark, (s as { focused?: boolean }).focused),
                  ]}
                >
                  <Text style={{ flex: 1, fontFamily: on ? font.medium : font.body, fontSize: 16, lineHeight: 24, color: on ? c.ink : c.text }}>{i.title}</Text>
                  {i.kind === 'scene' && <Chip label="3D" tone="ink" />}
                </Pressable>
              );
            })}
        </View>
      ))}
    </View>
  );
  const stage = open && (
    <View key={open.kind + open.id} style={{ gap: 16 }}>
      <Demo eager kind={open.kind} id={open.id} />
      {open.lessons.length > 0 && (
        <Txt>
          Dùng trong bài:{' '}
          {open.lessons.map((l, i) => (
            <React.Fragment key={l.id}>
              {i ? '; ' : ''}
              {l.available ? (
                <Link href={{ pathname: '/lesson/[id]', params: { id: l.id } }} style={{ color: c.ink, textDecorationLine: 'underline' }}>
                  {l.title}
                </Link>
              ) : (
                l.title
              )}
            </React.Fragment>
          ))}
        </Txt>
      )}
    </View>
  );

  return (
    <Page title="Phòng lab" width={1280}>
      {(two || !open) && (
        <View style={{ gap: 8 }}>
          <Txt v="title">Phòng lab</Txt>
          <Txt style={{ maxWidth: 720 }}>Mọi mô phỏng và cảnh 3D để bạn nghịch tự do. Cứ thử làm hỏng, rồi tìm cách sửa.</Txt>
        </View>
      )}
      {error && !catalog ? (
        <LoadError error={error} onRetry={reload} />
      ) : two ? (
        <View style={{ flexDirection: 'row', gap: 36 }}>
          <View style={{ width: 310 }}>{list}</View>
          <View style={{ flex: 1, minWidth: 0 }}>{stage}</View>
        </View>
      ) : open ? (
        <>
          <Btn small label="Về danh sách" onPress={() => show()} style={{ alignSelf: 'flex-start' }} />
          {stage}
        </>
      ) : (
        list
      )}
    </Page>
  );
}
