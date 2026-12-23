import { router, useLocalSearchParams } from 'expo-router';
import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { Blocks, List } from '@/components/Blocks';
import { Icon } from '@/components/Icon';
import { WIDE, gridPaper } from '@/components/Page';
import { InlineError, LoadError, Loading } from '@/components/States';
import { useCatalog } from '@/components/catalog';
import { api } from '@/lib/api';
import { messageOf, useLoad, useTitle } from '@/lib/hooks';
import type { Lesson, Source, StageId } from '@/lib/types';
import { font, radius, size, useTheme } from '@/theme';
import { Btn, Inline, Txt, focusRing } from '@/ui';
import { ExplainStage } from './ExplainStage';
import { QuizStage } from './QuizStage';
import { STAGES, firstOpen, isStage } from './stages';

const CodeStage = lazy(() => import('./CodeStage'));

/** Thanh sáu phần nằm bên trái từ bề rộng này. Hẹp hơn thì thành thanh gọn phía trên. */
const RAIL = 1160;

export function LessonScreen() {
  const { id, chang } = useLocalSearchParams<{ id: string; chang?: string }>();
  const { data: lesson, error, reload, setData } = useLoad(() => api.lesson(id), id);
  const { reload: reloadCatalog } = useCatalog();
  const { c } = useTheme();
  useTitle(lesson?.title ?? 'Bài học');

  // Rời bài thì lộ trình và số thẻ đến hạn phải mới.
  useEffect(() => () => void reloadCatalog(), [reloadCatalog]);

  if (!lesson)
    return (
      <ScrollView style={{ flex: 1, backgroundColor: c.paper }} contentContainerStyle={{ padding: 24 }}>
        {error ? <LoadError error={error} onRetry={reload} /> : <Loading label="Đang mở bài..." />}
      </ScrollView>
    );
  const stage = isStage(chang) ? chang : firstOpen(lesson);
  return <Opened key={lesson.id} lesson={lesson} stage={stage} update={setData} />;
}

type OpenedProps = { lesson: Lesson; stage: StageId; update: (f: (l: Lesson) => Lesson) => void };

function Opened({ lesson, stage, update }: OpenedProps) {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const rail = width >= RAIL;
  const roomy = width >= WIDE;
  const at = STAGES.findIndex((s) => s.id === stage);
  const next = STAGES[at + 1];
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState('');
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const go = (to: StageId) => {
    setFailed('');
    router.setParams({ chang: to });
    scroller.current?.scrollTo({ y: 0, animated: false });
  };
  // Giữ phần đang mở trên URL kể cả khi vào bài không có ?chang.
  const { chang } = useLocalSearchParams<{ chang?: string }>();
  useEffect(() => {
    if (chang !== stage) router.setParams({ chang: stage });
  }, [chang, stage]);

  const finish = async () => {
    if (!next) return;
    if (!lesson.progress.stages[stage]) {
      setBusy(true);
      setFailed('');
      try {
        const progress = await api.setStage(lesson.id, stage, true);
        update((l) => ({ ...l, progress }));
      } catch (e) {
        setBusy(false);
        setFailed(messageOf(e));
        return;
      }
      setBusy(false);
    }
    go(next.id);
  };

  const read = lesson.stages.find((s) => s.id === stage);
  const nav = <Stages lesson={lesson} stage={stage} onGo={go} compact={!rail} />;
  const wideStage = stage === 'tu-code';

  return (
    <View style={{ flex: 1, backgroundColor: c.paper }}>
      {!rail && nav}
      <ScrollView ref={scroller} style={{ flex: 1 }} contentContainerStyle={[{ flexGrow: 1, flexDirection: 'row', justifyContent: 'center' }, gridPaper(c)]}>
        {rail && nav}
        <View
          role="main"
          style={{ flex: 1, minWidth: 0, maxWidth: wideStage ? 1360 : 1044, backgroundColor: c.sheet, borderColor: c.line, borderLeftWidth: rail ? 1 : 0, borderRightWidth: roomy ? 1 : 0, paddingHorizontal: roomy ? 40 : 16, paddingTop: roomy ? 36 : 20, paddingBottom: 80, gap: 24 }}
        >
          <View style={{ gap: 8, maxWidth: 800 }}>
            <Txt v="title" style={width < 600 ? { fontSize: 26, lineHeight: 35 } : undefined}>
              {lesson.title}
            </Txt>
            <Txt tone="muted">
              {lesson.track.title}, khoảng {lesson.minutes} phút.
            </Txt>
          </View>
          {stage === 'doan' && lesson.goals.length > 0 && (
            <View style={{ gap: 8, maxWidth: 720, paddingBottom: 20, borderBottomWidth: 1, borderColor: c.grid }}>
              <Txt v="h3">Mục tiêu của bài</Txt>
              <List items={lesson.goals} />
            </View>
          )}
          <View key={stage} style={{ gap: 28 }}>
            {read ? (
              <Blocks blocks={read.blocks} memoryKey={`${lesson.id}/${stage}`} />
            ) : stage === 'tu-code' ? (
              <Suspense fallback={<Loading label="Đang mở trình soạn code..." />}>
                <CodeStage lesson={lesson} update={update} />
              </Suspense>
            ) : stage === 'nho-lai' ? (
              <QuizStage lesson={lesson} update={update} />
            ) : (
              <ExplainStage lesson={lesson} update={update} onGo={go} />
            )}
            {stage === 'lam-theo' && lesson.sources.length > 0 && <Sources sources={lesson.sources} />}
            {next && (
              <View style={{ gap: 10, alignItems: 'flex-start', borderTopWidth: 1, borderColor: c.grid, paddingTop: 24 }}>
                <Btn kind={read || lesson.progress.stages[stage] ? 'primary' : 'outline'} disabled={busy} label={busy ? 'Đang lưu...' : nextLabel(stage, next.name)} onPress={read ? finish : () => go(next.id)} />
                {failed ? <InlineError>{failed}</InlineError> : null}
                {!read && !lesson.progress.stages[stage] ? (
                  <Txt v="small" tone="muted">
                    {stage === 'tu-code' ? 'Phần này xong khi mọi bài đều qua hết test. Bạn vẫn có thể đi tiếp và quay lại sau.' : 'Phần này xong khi bạn đạt từ 80%. Bạn vẫn có thể đi tiếp và quay lại sau.'}
                  </Txt>
                ) : null}
              </View>
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const nextLabel = (stage: StageId, name: string) => (stage === 'doan' || stage === 'hieu' || stage === 'lam-theo') ? `Xong phần này, sang ${name}` : `Sang phần ${name}`;

function Stages({ lesson, stage, onGo, compact }: { lesson: Lesson; stage: StageId; onGo: (s: StageId) => void; compact: boolean }) {
  const { c } = useTheme();
  const strip = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const spots = useRef<Record<string, number>>({});
  useEffect(() => {
    if (compact) strip.current?.scrollTo({ x: Math.max(0, (spots.current[stage] ?? 0) - 60), animated: false });
  }, [compact, stage]);

  const items = STAGES.map((s, i) => {
    const here = s.id === stage;
    const done = lesson.progress.stages[s.id];
    return (
      <Pressable
        key={s.id}
        role="link"
        aria-current={here ? 'step' : undefined}
        aria-label={`Phần ${i + 1}: ${s.name}${done ? ', đã xong' : ''}`}
        onLayout={(e) => {
          spots.current[s.id] = e.nativeEvent.layout.x;
        }}
        onPress={() => onGo(s.id)}
        style={(p) => [
          { flexDirection: 'row', alignItems: compact ? 'center' : 'flex-start', gap: compact ? 7 : 12, borderRadius: radius.control, minHeight: 44, paddingVertical: compact ? 5 : 9, paddingHorizontal: compact ? 9 : 12, backgroundColor: here ? c.markSoft : 'transparent' },
          focusRing(c.mark, (p as { focused?: boolean }).focused),
        ]}
      >
        <View style={{ width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: done ? c.court : here ? c.mark : c.line, backgroundColor: done ? c.court : here ? c.mark : c.sheet }}>
          {done ? <Icon name="check" size={15} width={3} color={c.sheet} /> : <Text style={{ fontFamily: font.medium, fontSize: 13, color: here ? '#1D2136' : c.muted }}>{i + 1}</Text>}
        </View>
        <View style={{ flexShrink: 1 }}>
          <Text style={{ fontFamily: here ? font.medium : font.body, fontSize: compact ? size.sm : 16, lineHeight: 25, color: here ? c.markText : c.text }}>{s.name}</Text>
          {!compact && <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: here ? c.markText : c.muted }}>{s.does}</Text>}
        </View>
      </Pressable>
    );
  });
  if (compact)
    return (
      <View role="navigation" aria-label="Sáu phần của bài" style={{ backgroundColor: c.sheet, borderBottomWidth: 1, borderColor: c.line }}>
        <ScrollView ref={strip} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 2, paddingHorizontal: 8, paddingVertical: 5, flexGrow: 1, justifyContent: 'center' }}>
          {items}
        </ScrollView>
      </View>
    );
  return (
    <View style={{ width: 236, backgroundColor: c.paper }}>
      <View role="navigation" aria-label="Sáu phần của bài" style={{ position: 'sticky' as 'relative', top: 0, padding: 14, paddingTop: 32, gap: 4, margin: 0, backgroundColor: c.paper }}>
        {items}
      </View>
    </View>
  );
}

const KIND: Record<Source['kind'], string> = { docs: 'Tài liệu gốc', book: 'Sách', paper: 'Bài báo khoa học', '200lab': 'Bài học trên 200Lab', monsport: 'File trong MONSPORT' };

function Sources({ sources }: { sources: Source[] }) {
  return (
    <View style={{ gap: 10, maxWidth: 720 }}>
      <Txt v="h3">Nguồn để đọc thêm</Txt>
      {sources.map((s) => (
        <View key={s.url + s.title}>
          <Txt style={{ lineHeight: 26 }}>{/^https?:\/\//.test(s.url) ? <Inline text={`[${s.title.replace(/[[\]]/g, '')}](${s.url})`} /> : <Inline text={`\`${s.url}\``} />}</Txt>
          <Txt v="small" tone="muted">
            {KIND[s.kind]}
          </Txt>
        </View>
      ))}
    </View>
  );
}
