import { Link } from 'expo-router';
import React from 'react';
import { Text, View, useWindowDimensions } from 'react-native';
import { Page } from '@/components/Page';
import { LoadError, Loading } from '@/components/States';
import { doneCount, trackPct, useCatalog } from '@/components/catalog';
import { api } from '@/lib/api';
import { isWeb, useLoad } from '@/lib/hooks';
import { weeksOf, type Day } from '@/lib/text';
import type { Stats } from '@/lib/types';
import { font, useTheme, type Colors, type Mode } from '@/theme';
import { Meter, Row, Segmented, Txt } from '@/ui';

export function StatsScreen() {
  const { c, mode, setMode } = useTheme();
  const { data, error, reload } = useLoad(api.stats, 'stats');
  const { catalog } = useCatalog(true);
  return (
    <Page title="Tiến độ" width={880}>
      <Txt v="title">Tiến độ</Txt>
      {data ? <Numbers s={data} /> : error ? <LoadError error={error} onRetry={reload} /> : <Loading label="Đang cộng sổ..." />}
      {catalog && (
        <View style={{ gap: 14 }}>
          <Txt v="h2">Từng chặng</Txt>
          {catalog.tracks.map((t) => (
            <View key={t.id} style={{ gap: 6, paddingVertical: 4 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Txt style={{ flexShrink: 1 }}>{t.title}</Txt>
                <Txt v="small" tone="muted">
                  {doneCount(t)} trên {t.lessons.length} bài
                </Txt>
              </Row>
              <Meter value={trackPct(t)} label={`Tiến độ ${t.title}`} />
            </View>
          ))}
        </View>
      )}
      <View style={{ gap: 12, borderTopWidth: 1, borderColor: c.grid, paddingTop: 24 }}>
        <Txt v="h2">Giao diện</Txt>
        <Segmented<Mode>
          label="Giao diện sáng hay tối"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'light', label: 'Sáng' },
            { value: 'dark', label: 'Tối' },
            { value: 'system', label: 'Theo máy' },
          ]}
        />
        <Link href="/cach-hoc" style={{ fontFamily: font.medium, fontSize: 16, lineHeight: 30, color: c.ink, textDecorationLine: 'underline' }}>
          Cách học trên Sân Tập
        </Link>
      </View>
    </Page>
  );
}

function Numbers({ s }: { s: Stats }) {
  const { c } = useTheme();
  const rows: [string, string][] = [
    ['Bài đã xong', `${s.lessonsDone} trên ${s.lessonsTotal}`],
    ['Bài tập code đã qua', `${s.exercisesPassed} trên ${s.exercisesTotal}`],
    ['Thẻ trong lịch ôn', `${s.cardsTotal}`],
    ['Thẻ đến hạn', `${s.dueCount}`],
  ];
  return (
    <>
      <Calendar s={s} />
      <View style={{ maxWidth: 480 }}>
        {rows.map(([k, v], i) => (
          <Row key={k} style={{ justifyContent: 'space-between', paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderColor: c.grid }}>
            <Txt>{k}</Txt>
            <Txt strong>{v}</Txt>
          </Row>
        ))}
      </View>
    </>
  );
}

const shade = (c: Colors, d: Day) => (d.future ? 'transparent' : d.count === 0 ? c.sunken : c.court);
const fade = (d: Day) => (d.future || d.count === 0 ? 1 : d.count < 3 ? 0.4 : d.count < 8 ? 0.7 : 1);
const NAMES = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

function Calendar({ s }: { s: Stats }) {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const weeks = weeksOf(s.days, new Date());
  const days = weeks.flat().filter((d) => d.count > 0).length;
  const cell = width < 600 ? 20 : 26;
  const vn = (iso: string) => iso.split('-').reverse().slice(0, 2).map(Number).join('/');
  const say = `Trong 12 tuần qua bạn học ${days} ngày.`;
  return (
    <View style={{ gap: 14 }}>
      <Txt v="h2">{s.streak ? `Chuỗi ${s.streak} ngày liền` : 'Chưa có chuỗi ngày nào'}</Txt>
      <Txt>
        {say} {s.streak ? 'Học một phần mỗi ngày là đủ giữ chuỗi.' : 'Học một phần hôm nay để bắt đầu.'}
      </Txt>
      <View role="img" aria-label={say} style={{ flexDirection: 'row', gap: 3 }}>
        <View style={{ gap: 3, marginRight: 4 }}>
          {NAMES.map((n) => (
            <Text key={n} style={{ height: cell, lineHeight: cell, fontFamily: font.body, fontSize: 12.5, color: c.muted }}>
              {n}
            </Text>
          ))}
          <Text style={{ height: 20 }}> </Text>
        </View>
        {weeks.map((w, i) => (
          <View key={i} style={{ gap: 3 }}>
            {w.map((d) => (
              <View
                key={d.date}
                {...(isWeb ? ({ dataSet: { day: d.date } } as object) : null)}
                style={{ width: cell, height: cell, borderWidth: 1, borderColor: d.future ? c.grid : d.count ? c.court : c.grid, borderStyle: d.future ? 'dashed' : 'solid', borderRadius: 2 }}
              >
                <View style={{ flex: 1, backgroundColor: shade(c, d), opacity: fade(d) }} />
              </View>
            ))}
            {i % 4 === 0 || i === 11 ? (
              <Text style={{ width: cell, height: 20, fontFamily: font.body, fontSize: 12.5, lineHeight: 20, color: c.muted, overflow: 'visible', ...(isWeb ? ({ whiteSpace: 'nowrap' } as object) : null) }}>{vn(w[0].date)}</Text>
            ) : null}
          </View>
        ))}
      </View>
      <Txt v="small" tone="muted">
        Ô càng đậm, hôm đó bạn học càng nhiều.
      </Txt>
    </View>
  );
}
