import { Link, router } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import { Icon } from '@/components/Icon';
import { Page } from '@/components/Page';
import { Boundary, LoadError, Loading } from '@/components/States';
import { doneCount, lessonsOf, trackPct, unit, useCatalog } from '@/components/catalog';
import { useScenes } from '@/components/registry';
import { useGoal } from '@/lib/goal';
import { isWeb } from '@/lib/hooks';
import { nextInPath, pathSteps, pickGoal, summarize, type Step } from '@/lib/paths';
import type { Catalog, LessonRef, RolePath, Track } from '@/lib/types';
import { font, radius, size, useReducedMotion, useTheme } from '@/theme';
import { Btn, Chip, Meter, Panel, Row, Segmented, Txt, focusRing } from '@/ui';

export function HomeScreen() {
  const { catalog, error, reload } = useCatalog(true);
  return (
    <Page title="Lộ trình" width={1240} bare>
      {catalog ? <Home catalog={catalog} /> : error ? <LoadError error={error} onRetry={reload} /> : <Loading label="Đang mở lộ trình..." />}
    </Page>
  );
}

function Home({ catalog }: { catalog: Catalog }) {
  const paths = catalog.paths ?? [];
  const [saved, save] = useGoal();
  const path = pickGoal(saved, paths);
  return (
    <>
      {paths.length > 0 && (
        <View style={{ gap: 10 }}>
          <Txt v="h2">Bạn muốn đi hướng nào?</Txt>
          <Segmented label="Bạn muốn đi hướng nào?" value={path?.id ?? 'all'} onChange={save} options={[...paths.map((p) => ({ value: p.id, label: p.title })), { value: 'all', label: 'Học tất cả' }]} />
        </View>
      )}
      {path ? <RoleView key={path.id} catalog={catalog} path={path} /> : <AllTracks catalog={catalog} />}
    </>
  );
}

function AllTracks({ catalog }: { catalog: Catalog }) {
  const { width } = useWindowDimensions();
  const reduced = useReducedMotion();
  const wide = width >= 1100;
  const { tracks, today } = catalog;
  const hereId = today.continueLesson?.id ?? lessonsOf(tracks).find((l) => l.available && l.progress.status !== 'done')?.id;

  const jump = useCallback(
    (trackId: string) => {
      if (!isWeb) return;
      const el = document.getElementById(`track-${trackId}`);
      el?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
      el?.focus({ preventScroll: true });
    },
    [reduced],
  );

  return (
    <>
      <View style={{ flexDirection: wide ? 'row' : 'column', gap: 20 }}>
        {/* Toà nhà 15 tầng cần cao hơn thì tên các tầng mới không đè nhau. */}
        <Tower tracks={tracks} onNavigate={jump} height={width < 600 ? 480 : 600} grow={wide} />
        <Next catalog={catalog} hereId={hereId} width={wide ? 348 : undefined} />
      </View>
      <Tracks tracks={tracks} hereId={hereId} />
    </>
  );
}

/** Một hướng đi: tóm tắt, bài tiếp theo, rồi các chặng theo đúng thứ tự. */
function RoleView({ catalog, path }: { catalog: Catalog; path: RolePath }) {
  const steps = useMemo(() => pathSteps(path, catalog.tracks), [path, catalog.tracks]);
  const next = nextInPath(steps, catalog.today.continueLesson?.id);
  const all = summarize(steps.flatMap((s) => s.lessons));
  // Chỉ mở sẵn chặng đang đứng, để một hướng gần trăm bài vẫn nhìn được toàn cảnh.
  const [toggled, setToggled] = useState<Record<number, boolean>>({});
  const isOpen = (i: number) => toggled[i] ?? i === (next?.step ?? 0);
  return (
    <>
      <View style={{ gap: 10 }}>
        <Txt v="title">{path.title}</Txt>
        <Txt style={{ maxWidth: 720 }}>{path.summary}</Txt>
        <Row gap={14} wrap={false} style={{ maxWidth: 480 }}>
          <Meter value={all.pct} label={`Tiến độ hướng ${path.title}`} />
          <Txt v="small" tone="muted">
            {all.done} trên {all.total} bài
          </Txt>
        </Row>
        {all.ready < all.total && (
          <Txt v="small" tone="muted">
            {all.total - all.ready} bài trong hướng này đang soạn.
          </Txt>
        )}
      </View>
      <Next catalog={catalog} hereId={next?.lesson.id} step={next ? steps[next.step].title : undefined} />
      <View>
        {steps.map((s, i) => (
          <StepSheet key={i} no={i + 1} step={s} hereId={next?.lesson.id} last={i === steps.length - 1} open={isOpen(i)} onToggle={() => setToggled((v) => ({ ...v, [i]: !isOpen(i) }))} />
        ))}
      </View>
    </>
  );
}

function StepSheet({ no, step, hereId, last, open, onToggle }: { no: number; step: Step; hereId?: string; last: boolean; open: boolean; onToggle: () => void }) {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const gutter = width < 600 ? 34 : 48;
  const sum = summarize(step.lessons);
  const done = sum.total > 0 && sum.done === sum.total;
  const here = step.lessons.some((l) => l.id === hereId);
  return (
    <View style={{ flexDirection: 'row' }}>
      <View style={{ width: gutter }}>
        {!last && <View style={{ position: 'absolute', left: 11, top: 28, bottom: 0, width: 4, backgroundColor: done ? c.court : c.line }} />}
        <View style={{ width: 26, height: 26, marginTop: 16, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? c.court : here ? c.mark : c.sunken }}>
          <Text style={{ fontFamily: font.bold, fontSize: size.sm, color: done ? c.sheet : here ? '#3A2800' : c.text }}>{no}</Text>
        </View>
      </View>
      <View style={{ flex: 1, minWidth: 0, paddingBottom: 16 }}>
        <View role="region" aria-label={`Bước ${no}: ${step.title}`} style={{ backgroundColor: c.sheet, borderWidth: 1, borderColor: here ? c.mark : c.line, borderRadius: radius.sheet }}>
          <View style={{ padding: width < 600 ? 14 : 20, gap: 8 }}>
            <Txt v="h3">{step.title}</Txt>
            <Txt v="small" style={{ maxWidth: 720 }}>
              {step.outcome}
            </Txt>
            <Row gap={14} wrap={false} style={{ maxWidth: 420 }}>
              <Meter value={sum.pct} label={`Tiến độ bước ${step.title}`} />
              <Txt v="small" tone="muted">
                {sum.done} trên {sum.total} bài
              </Txt>
            </Row>
            <Btn small label={open ? 'Thu gọn' : `Xem ${sum.total} bài`} a11y={`${open ? 'Thu gọn' : 'Xem các bài'} của bước ${no}`} onPress={onToggle} style={{ alignSelf: 'flex-start' }} />
          </View>
          {open && step.lessons.map((l) => <LessonRow key={l.id} lesson={l} here={l.id === hereId} />)}
        </View>
      </View>
    </View>
  );
}

function Tower({ tracks, onNavigate, height, grow }: { tracks: Track[]; onNavigate: (id: string) => void; height: number; grow: boolean }) {
  const { c } = useTheme();
  const { value, error, retry } = useScenes();
  const props = useMemo(() => ({ tracks: tracks.map((t) => ({ id: t.id, title: t.title, level: t.level, pct: Math.round(trackPct(t) * 100) })) }), [tracks]);
  return (
    <View role="region" aria-label="Tòa nhà hệ thống, mỗi tầng là một chặng học" style={{ flex: grow ? 1 : undefined, minWidth: 0, minHeight: height, justifyContent: 'center', backgroundColor: c.sheet, borderWidth: 1, borderColor: c.line, borderRadius: radius.sheet, overflow: 'hidden' }}>
      {value ? (
        <Boundary what="Tòa nhà 3D">
          <value.Scene3D id="tower" props={props} height={height} onNavigate={onNavigate} />
        </Boundary>
      ) : (
        <View style={{ padding: 24, gap: 12, alignItems: 'flex-start' }}>
          {error ? (
            <>
              <Txt>Chưa tải được tòa nhà 3D. Lộ trình bên dưới vẫn dùng được.</Txt>
              <Btn small label="Tải lại tòa nhà" onPress={retry} />
            </>
          ) : (
            <Loading label="Đang dựng tòa nhà..." />
          )}
        </View>
      )}
    </View>
  );
}

function Next({ catalog, hereId, width, step }: { catalog: Catalog; hereId?: string; width?: number; step?: string }) {
  const { c } = useTheme();
  const { today, tracks } = catalog;
  const track = tracks.find((t) => t.lessons.some((l) => l.id === hereId));
  const lesson = track?.lessons.find((l) => l.id === hereId);
  const started = lesson && lesson.progress.status === 'learning';
  const line = { borderTopWidth: 1, borderColor: c.grid, paddingTop: 14 };
  return (
    <Panel style={{ width, padding: 22, gap: 16, borderColor: c.line, justifyContent: 'space-between' }}>
      <View style={{ gap: 12 }}>
        {lesson && track ? (
          <>
            <Txt v="title" style={{ fontSize: 26, lineHeight: 36 }}>
              {started ? 'Học tiếp' : 'Bắt đầu'}: {lesson.title}
            </Txt>
            <Txt tone="muted" v="small">
              {step ?? track.title}, khoảng {lesson.minutes} phút
            </Txt>
            {started && <Meter value={unit(lesson.progress.pct)} tone="mark" label={`Đã học ${Math.round(unit(lesson.progress.pct) * 100)}% bài này`} />}
            <Btn kind="primary" label={started ? 'Học tiếp' : 'Vào bài'} a11y={`${started ? 'Học tiếp' : 'Vào bài'}: ${lesson.title}`} onPress={() => router.navigate(`/lesson/${lesson.id}`)} style={{ alignSelf: 'flex-start' }} />
          </>
        ) : (
          <Txt v="title" style={{ fontSize: 26, lineHeight: 36 }}>
            Bạn đã học hết các bài đang có
          </Txt>
        )}
      </View>
      <View style={{ gap: 14 }}>
        <Row style={[line, { justifyContent: 'space-between' }]}>
          <Txt style={{ flexShrink: 1 }}>{today.dueCount ? `${today.dueCount} thẻ đến hạn hôm nay` : 'Không có thẻ nào đến hạn'}</Txt>
          {today.dueCount > 0 && <Btn small label="Ôn ngay" onPress={() => router.navigate('/on-tap')} />}
        </Row>
        <Txt style={line}>
          {today.streak ? `Chuỗi ${today.streak} ngày liền` : 'Học một phần hôm nay để bắt đầu chuỗi ngày'}
          {today.minutesToday ? `, hôm nay ${today.minutesToday} phút` : ''}
        </Txt>
        <View style={line}>
          <Link href="/cach-hoc" style={{ fontFamily: font.medium, fontSize: 16, lineHeight: 26, color: c.ink, textDecorationLine: 'underline' }}>
            Vì sao học theo sáu phần
          </Link>
        </View>
      </View>
    </Panel>
  );
}

const LEVEL_SAYS: Record<Track['level'], string> = {
  Nền: 'Máy tính làm gì khi code của bạn chạy',
  Junior: 'Viết được một ứng dụng đúng và có test',
  Middle: 'Code dễ sửa, API đứng vững khi có sự cố',
  Senior: 'Nhiều máy, nhiều người dùng, dữ liệu vẫn đúng',
};

function Tracks({ tracks, hereId }: { tracks: Track[]; hereId?: string }) {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const gutter = width < 600 ? 30 : 44;
  return (
    <View style={{ gap: 0, marginTop: 12 }}>
      {tracks.map((t, i) => {
        // Mỗi mức chỉ mở đầu một lần. Chặng khác mức nằm sau đó tự ghi mức của nó.
        const opens = tracks.findIndex((x) => x.level === t.level) === i;
        const section = tracks.slice(0, i + 1).filter((x, j) => tracks.findIndex((y) => y.level === x.level) === j).pop()?.level;
        const here = t.lessons.some((l) => l.id === hereId);
        const done = doneCount(t) === t.lessons.length && t.lessons.length > 0;
        const last = i === tracks.length - 1;
        return (
          <View key={t.id} style={{ flexDirection: 'row' }}>
            <View style={{ width: gutter }}>
              <View style={{ position: 'absolute', left: 9, top: i === 0 ? 20 : 0, bottom: last ? undefined : 0, height: last ? (opens ? 100 : 40) : undefined, width: 4, backgroundColor: done ? c.court : c.line }} />
            </View>
            <View style={{ flex: 1, minWidth: 0, paddingBottom: 24, gap: 14 }}>
              {opens && (
                <View style={{ backgroundColor: c.paper, alignSelf: 'flex-start', paddingRight: 14, paddingVertical: 4, marginTop: i ? 16 : 0 }}>
                  <View style={{ position: 'absolute', left: 1 - gutter, top: 15, width: 20, height: 20, backgroundColor: here ? c.mark : c.ink }} />
                  <Txt v="title" style={{ fontSize: 28, lineHeight: 38 }}>
                    {t.level}
                  </Txt>
                  <Txt tone="muted">{LEVEL_SAYS[t.level]}</Txt>
                </View>
              )}
              <TrackSheet track={t} hereId={hereId} level={section === t.level ? undefined : t.level} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

function TrackSheet({ track, hereId, level }: { track: Track; hereId?: string; level?: string }) {
  const { c } = useTheme();
  const done = doneCount(track);
  return (
    <View id={`track-${track.id}`} tabIndex={-1} role="region" aria-label={track.title} style={{ backgroundColor: c.sheet, borderWidth: 1, borderColor: c.line, borderRadius: radius.sheet, ...(isWeb ? ({ scrollMarginTop: 16, outlineStyle: 'none' } as object) : null) }}>
      <View style={{ padding: 20, paddingBottom: 16, gap: 8 }}>
        <Txt v="h2">{track.title}</Txt>
        {level && (
          <Row>
            <Chip label={`Mức ${level}`} />
          </Row>
        )}
        <Txt style={{ maxWidth: 720 }}>{track.summary}</Txt>
        <Row gap={14} wrap={false} style={{ maxWidth: 420 }}>
          <Meter value={trackPct(track)} label={`Tiến độ ${track.title}`} />
          <Txt v="small" tone="muted">
            {done} trên {track.lessons.length} bài
          </Txt>
        </Row>
      </View>
      {track.lessons.map((l) => (
        <LessonRow key={l.id} lesson={l} here={l.id === hereId} />
      ))}
    </View>
  );
}

const stateOf = (l: LessonRef) => (!l.available ? 'Đang soạn' : l.progress.status === 'done' ? 'Đã xong' : l.progress.status === 'learning' ? `Đang học, ${Math.round(unit(l.progress.pct) * 100)}%` : 'Chưa học');

function LessonRow({ lesson: l, here }: { lesson: LessonRef; here: boolean }) {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const narrow = width < 700;
  const done = l.progress.status === 'done';
  const learning = l.progress.status === 'learning';
  const marks = (
    <Row gap={6}>
      {l.scenes.length > 0 && <Chip label="3D" tone={l.available ? 'ink' : 'muted'} />}
      {l.sims.length > 0 && <Chip label="mô phỏng" />}
    </Row>
  );
  const body = (focused?: boolean, hovered?: boolean) => (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 9, paddingHorizontal: 20, borderTopWidth: 1, borderColor: c.grid, backgroundColor: here ? c.markSoft : hovered ? c.sunken : 'transparent' }, focusRing(c.mark, focused), focused ? ({ outlineOffset: -3 } as object) : null]}>
      <View style={{ width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', borderWidth: l.available ? 2 : 1, borderStyle: l.available ? 'solid' : 'dashed', borderColor: done ? c.court : here || learning ? c.mark : c.line, backgroundColor: done ? c.court : 'transparent' }}>
        {done ? <Icon name="check" size={14} width={3.2} color={c.sheet} /> : learning ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c.mark }} /> : null}
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: narrow ? 4 : 0 }}>
        <Text style={{ fontFamily: here ? font.medium : font.body, fontSize: 16, lineHeight: 25, color: l.available ? (here ? c.markText : c.text) : c.muted }}>{l.title}</Text>
        {narrow && (
          <Row gap={8}>
            <Text style={{ fontFamily: font.body, fontSize: 13.5, lineHeight: 22, color: here ? c.markText : c.muted }}>
              {l.minutes} phút, {stateOf(l).toLowerCase()}
            </Text>
            {marks}
          </Row>
        )}
      </View>
      {!narrow && (
        <>
          {marks}
          <Text style={{ width: 62, textAlign: 'right', fontFamily: font.body, fontSize: size.sm, color: here ? c.markText : c.muted }}>{l.minutes} phút</Text>
          <Text style={{ width: 124, textAlign: 'right', fontFamily: done || here ? font.medium : font.body, fontSize: size.sm, color: done ? c.court : here ? c.markText : c.muted }}>{stateOf(l)}</Text>
        </>
      )}
    </View>
  );
  if (!l.available) return body();
  return (
    <Link href={`/lesson/${l.id}`} asChild>
      <Pressable style={{ width: '100%', ...(isWeb ? ({ outlineStyle: 'none' } as object) : null) }}>{(s) => body((s as { focused?: boolean }).focused, (s as { hovered?: boolean }).hovered)}</Pressable>
    </Link>
  );
}
