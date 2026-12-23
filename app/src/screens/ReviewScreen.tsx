import { Link, router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import { Page } from '@/components/Page';
import { InlineError, LoadError, Loading } from '@/components/States';
import { useCatalog } from '@/components/catalog';
import { api } from '@/lib/api';
import { isWeb, messageOf, useKeys, useLoad } from '@/lib/hooks';
import { reviewStep, startReview, untilWords } from '@/lib/review';
import type { Grade, ReviewQueue } from '@/lib/types';
import { font, radius, useTheme } from '@/theme';
import { Btn, Inline, Meter, Row, Txt, focusRing } from '@/ui';

const GRADES: { g: Grade; name: string; means: string }[] = [
  { g: 1, name: 'Quên', means: 'Không nhớ ra' },
  { g: 2, name: 'Khó', means: 'Nhớ ra, rất vất vả' },
  { g: 3, name: 'Nhớ', means: 'Nhớ ra sau khi nghĩ' },
  { g: 4, name: 'Dễ', means: 'Bật ra ngay' },
];

export function ReviewScreen() {
  const { data, error, reload } = useLoad(api.review, 'review');
  const [round, setRound] = useState(0);
  return (
    <Page title="Ôn tập" width={760}>
      <Txt v="title">Ôn tập</Txt>
      {!data ? (
        error ? (
          <LoadError error={error} onRetry={reload} />
        ) : (
          <Loading label="Đang lấy thẻ đến hạn..." />
        )
      ) : (
        <Round
          key={round}
          first={data}
          onMore={async () => {
            await reload();
            setRound((r) => r + 1);
          }}
        />
      )}
    </Page>
  );
}

function Round({ first, onMore }: { first: ReviewQueue; onMore: () => Promise<void> }) {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const { reload: reloadCatalog } = useCatalog();
  const [s, setS] = useState(() => startReview(first.due));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [after, setAfter] = useState<ReviewQueue | null>(null);
  const card = s.queue[0];

  const flip = () => setS((x) => reviewStep(x, { type: 'flip' }));
  const grade = async (g: Grade) => {
    if (busy || !card || !s.flipped) return;
    setBusy(true);
    setError('');
    try {
      const r = await api.grade(card, g);
      const next = reviewStep(s, { type: 'graded', grade: g, intervalDays: r.intervalDays, dueAt: r.dueAt, now: Date.now() });
      setS(next);
      if (!next.queue.length) {
        void reloadCatalog();
        api.review().then(setAfter, () => {});
      }
    } catch (e) {
      setError(`${messageOf(e)} Thẻ này chưa được ghi lại, hãy chấm lại.`);
    }
    setBusy(false);
  };

  useKeys((e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !card) return;
    const el = e.target as HTMLElement;
    if (el.closest('input, textarea, [role="dialog"]')) return;
    if (e.key === ' ' && !s.flipped && !el.closest('a, button, [role="button"]')) {
      e.preventDefault();
      flip();
    } else if (/^[1-4]$/.test(e.key)) void grade(Number(e.key) as Grade);
  });

  if (!first.due.length && !s.graded)
    return (
      <View style={{ gap: 16, alignItems: 'flex-start' }}>
        <Txt v="h2">Hôm nay không có thẻ nào đến hạn</Txt>
        <Txt>
          Thẻ tới đây từ các bài bạn học. Khi bạn nộp câu trả lời ở phần Nhớ lại, các thẻ của bài đó vào lịch ôn. Mỗi thẻ quay lại đúng lúc bạn sắp quên, lần sau xa hơn lần trước.
        </Txt>
        {first.nextDueAt ? <Txt>Thẻ gần nhất đến hạn {untilWords(first.nextDueAt, Date.now())}.</Txt> : null}
        <Btn kind="primary" label="Về lộ trình" onPress={() => router.navigate('/')} />
      </View>
    );

  if (!card)
    return (
      <View style={{ gap: 16, alignItems: 'flex-start' }}>
        <Txt v="h2" tone="court" live>
          Xong lượt ôn: {s.graded} lần lật thẻ, quên {s.forgot}
        </Txt>
        {s.last ? <Txt>Thẻ vừa rồi: gặp lại {s.last.words}.</Txt> : null}
        {after?.due.length ? (
          <>
            <Txt>Còn {after.dueCount} thẻ đến hạn.</Txt>
            <Btn kind="primary" label="Ôn tiếp" onPress={() => void onMore()} />
          </>
        ) : (
          <>
            {after?.nextDueAt ? <Txt>Thẻ tiếp theo đến hạn {untilWords(after.nextDueAt, Date.now())}. Quay lại lúc đó, đừng ôn sớm hơn.</Txt> : null}
            <Btn kind="primary" label="Về lộ trình" onPress={() => router.navigate('/')} />
          </>
        )}
      </View>
    );

  const total = s.graded + s.queue.length;
  return (
    <View style={{ gap: 20 }}>
      <Row wrap={false} gap={14}>
        <Meter value={s.graded / total} label="Tiến độ lượt ôn" />
        <Txt v="small" tone="muted">
          Còn {s.queue.length} thẻ
        </Txt>
      </Row>
      <View style={{ minHeight: 24 }}>
        {s.last ? (
          <Txt v="small" tone={s.last.grade === 1 ? 'red' : 'court'} live>
            Thẻ vừa rồi: gặp lại {s.last.words}.
          </Txt>
        ) : (
          <Txt v="small" tone="muted">
            Nói câu trả lời thành tiếng, rồi mới lật thẻ.
          </Txt>
        )}
      </View>
      <View style={{ borderWidth: 1.5, borderColor: c.line, borderRadius: radius.sheet, minHeight: 300 }}>
        <View style={{ padding: width < 600 ? 20 : 32, gap: 14, minHeight: s.flipped ? undefined : 300, justifyContent: 'center' }}>
          <Txt v="small" tone="muted">
            {card.trackTitle}: <Link href={{ pathname: '/lesson/[id]', params: { id: card.lessonId } }} style={{ color: c.ink, textDecorationLine: 'underline' }}>{card.lessonTitle}</Link>
          </Txt>
          <Txt style={{ fontSize: 21, lineHeight: 34, fontFamily: font.medium }}>
            <Inline text={card.front} />
          </Txt>
        </View>
        {s.flipped && (
          <View style={{ flexGrow: 1, padding: width < 600 ? 20 : 32, borderTopWidth: 1.5, borderColor: c.line, borderStyle: 'dashed', backgroundColor: c.paper }}>
            <Txt live style={{ fontSize: 18.5, lineHeight: 31 }}>
              <Inline text={card.back} />
            </Txt>
          </View>
        )}
      </View>
      {s.flipped ? (
        <View style={{ gap: 12 }}>
          <Txt>Bạn nhớ tới đâu?</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {GRADES.map(({ g, name, means }) => (
              <Pressable
                key={g}
                role="button"
                aria-label={`${name}: ${means}`}
                aria-disabled={busy}
                onPress={() => void grade(g)}
                style={(p) => [
                  { flexGrow: 1, flexBasis: width < 600 ? '45%' : 0, minHeight: 68, padding: 12, borderWidth: 1.5, borderRadius: radius.control, borderColor: g === 1 ? c.red : c.ink, opacity: busy ? 0.6 : 1 },
                  focusRing(c.mark, (p as { focused?: boolean }).focused),
                ]}
              >
                <Text style={{ fontFamily: font.medium, fontSize: 16, lineHeight: 24, color: g === 1 ? c.red : c.ink }}>
                  {isWeb && width >= 600 ? `${g}. ` : ''}
                  {name}
                </Text>
                <Text style={{ fontFamily: font.body, fontSize: 13.5, lineHeight: 20, color: c.muted }}>{means}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : (
        <Row gap={14}>
          <Btn kind="primary" label="Lật thẻ" onPress={flip} />
          {isWeb && width >= 600 ? (
            <Txt v="small" tone="muted">
              Phím cách để lật, phím 1 tới 4 để chấm.
            </Txt>
          ) : null}
        </Row>
      )}
      {error ? <InlineError>{error}</InlineError> : null}
    </View>
  );
}
