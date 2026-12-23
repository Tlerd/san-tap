import React, { useState } from 'react';
import { TextInput, View } from 'react-native';
import { Choices } from '@/components/Choices';
import { InlineError } from '@/components/States';
import { api } from '@/lib/api';
import { messageOf } from '@/lib/hooks';
import { parseNumber, permutation, toOriginal } from '@/lib/shuffle';
import type { Lesson, QuizResult } from '@/lib/types';
import { font, radius, useTheme } from '@/theme';
import { Btn, Inline, Panel, Row, Txt } from '@/ui';
import { QUIZ_PASS, type LessonUpdate } from './stages';

type Answer = { order: number[]; picked: Set<number>; text: string };
const fresh = (l: Lesson): Answer[] => l.quiz.map((q) => ({ order: permutation(q.options?.length ?? 0), picked: new Set(), text: '' }));

export function QuizStage({ lesson, update }: { lesson: Lesson; update: LessonUpdate }) {
  const { c } = useTheme();
  const [answers, setAnswers] = useState(() => fresh(lesson));
  const [result, setResult] = useState<QuizResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const open = lesson.quiz.map((q, i) => (q.kind === 'number' ? parseNumber(answers[i].text) === null : answers[i].picked.size === 0)).flatMap((x, i) => (x ? [i + 1] : []));
  const set = (i: number, p: Partial<Answer>) => {
    setError('');
    setAnswers((a) => a.map((x, j) => (j === i ? { ...x, ...p } : x)));
  };

  const submit = async () => {
    if (open.length) return setError(open.length === 1 ? `Câu ${open[0]} chưa có câu trả lời. Không chắc thì cứ đoán.` : `Các câu ${open.join(', ')} chưa có câu trả lời. Không chắc thì cứ đoán.`);
    setBusy(true);
    setError('');
    try {
      const r = await api.submitQuiz(
        lesson.id,
        lesson.quiz.map((q, i) => (q.kind === 'number' ? [parseNumber(answers[i].text)!] : toOriginal(answers[i].order, answers[i].picked))),
      );
      setResult(r);
      update((l) => ({ ...l, progress: r.progress }));
    } catch (e) {
      setError(messageOf(e));
    }
    setBusy(false);
  };
  const again = () => {
    setAnswers(fresh(lesson));
    setResult(null);
    setError('');
  };

  if (!lesson.quiz.length) return <Txt>Bài này chưa có câu hỏi.</Txt>;
  const right = result?.items.filter((x) => x.correct).length ?? 0;
  const passed = right / lesson.quiz.length >= QUIZ_PASS;

  return (
    <View style={{ gap: 36, maxWidth: 720 }}>
      <View style={{ gap: 6 }}>
        <Txt v="h2">Nhớ lại mà không nhìn bài</Txt>
        <Txt>
          {lesson.quiz.length} câu hỏi, cần đúng từ 80%. Cố nhớ dù thấy khó: chính lúc lục trí nhớ là lúc bạn nhớ lâu hơn.
          {lesson.progress.quizBest !== null ? ` Điểm cao nhất của bạn là ${Math.round(lesson.progress.quizBest * 100)}%.` : ''}
        </Txt>
      </View>
      {lesson.quiz.map((q, i) => {
        const a = answers[i];
        const r = result?.items[i];
        const right = r?.answer ?? [];
        return (
          <View key={i} style={{ gap: 12 }}>
            <Row wrap={false} gap={10} style={{ alignItems: 'flex-start' }}>
              <Txt strong tone="ink">
                {i + 1}.
              </Txt>
              <View style={{ flex: 1 }}>
                <Txt style={{ fontFamily: font.medium }}>
                  <Inline text={q.q} />
                </Txt>
                {q.kind === 'multi' && (
                  <Txt v="small" tone="muted">
                    Chọn mọi phương án đúng.
                  </Txt>
                )}
              </View>
            </Row>
            {q.kind === 'number' ? (
              <Row>
                <TextInput
                  value={a.text}
                  onChangeText={(text) => set(i, { text })}
                  editable={!result}
                  inputMode="decimal"
                  accessibilityLabel={`Trả lời câu ${i + 1} bằng số${q.unit ? `, đơn vị ${q.unit}` : ''}`}
                  onSubmitEditing={() => void submit()}
                  style={{ width: 150, height: 46, borderWidth: 1.5, borderRadius: radius.control, borderColor: r ? (r.correct ? c.court : c.red) : c.line, backgroundColor: r ? (r.correct ? c.courtSoft : c.redSoft) : c.sheet, paddingHorizontal: 12, fontFamily: font.body, fontSize: 17, color: c.text }}
                />
                {q.unit ? <Txt>{q.unit}</Txt> : null}
              </Row>
            ) : (
              <Choices
                label={`Phương án câu ${i + 1}`}
                multi={q.kind === 'multi'}
                options={a.order.map((o) => ({ text: q.options![o], correct: right.includes(o) }))}
                selected={a.picked}
                revealed={!!result}
                onToggle={(k) => {
                  const picked = new Set(q.kind === 'multi' ? a.picked : []);
                  if (!picked.delete(k)) picked.add(k);
                  set(i, { picked });
                }}
              />
            )}
            {r && (
              <Panel tone={r.correct ? 'court' : 'red'}>
                <Txt strong>{r.correct ? 'Đúng.' : q.kind === 'number' && r.number !== undefined ? `Chưa đúng. Đáp án là ${r.number.toLocaleString('vi-VN')}${q.unit ? ` ${q.unit}` : ''}.` : 'Chưa đúng.'}</Txt>
                <Txt>
                  <Inline text={r.why} />
                </Txt>
              </Panel>
            )}
          </View>
        );
      })}
      <View style={{ gap: 12, alignItems: 'flex-start' }}>
        {result ? (
          <>
            <Txt v="h3" tone={passed ? 'court' : 'red'} live>
              Đúng {right} trên {lesson.quiz.length} câu. {passed ? 'Bạn đã qua phần này. Các thẻ của bài đã vào lịch ôn.' : 'Cần từ 80%. Đọc lại lý do của câu sai, nghỉ vài phút rồi làm lại.'}
            </Txt>
            <Btn label="Làm lại" onPress={again} />
          </>
        ) : (
          <Btn kind={lesson.progress.stages['nho-lai'] ? 'outline' : 'primary'} label={busy ? 'Đang chấm...' : 'Nộp câu trả lời'} disabled={busy} onPress={() => void submit()} />
        )}
        {error ? <InlineError>{error}</InlineError> : null}
      </View>
    </View>
  );
}
