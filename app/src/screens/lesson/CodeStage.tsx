import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Blocks } from '@/components/Blocks';
import { CodeBlock } from '@/components/CodeBlock';
import { CodeEditor } from '@/components/CodeEditor';
import { Icon } from '@/components/Icon';
import { InlineError, Loading, SaveNote } from '@/components/States';
import { api } from '@/lib/api';
import { isWeb, messageOf, useAutosave, useWidth } from '@/lib/hooks';
import { parseCompileError } from '@/lib/text';
import type { Exercise, Lesson, RunResult } from '@/lib/types';
import { font, radius, useTheme } from '@/theme';
import { Btn, Inline, Panel, Row, Segmented, Txt, focusRing } from '@/ui';
import type { LessonUpdate } from './stages';

const LEVEL = ['', 'Điền chỗ trống', 'Viết cả hàm', 'Tự thiết kế'];
const RUNNING: Record<Exercise['kind'], string> = {
  go: 'Đang biên dịch và chạy test Go. Lần đầu có thể lâu hơn vài giây.',
  file: 'Đang kiểm tra file của bạn từng dòng.',
  sql: 'Đang tạo bảng, nạp dữ liệu mẫu và chạy câu SQL của bạn.',
  js: 'Đang chạy test bằng Node.',
};

export default function CodeStage({ lesson, update }: { lesson: Lesson; update: LessonUpdate }) {
  const { c } = useTheme();
  const [id, setId] = useState(() => (lesson.exercises.find((e) => !e.passed) ?? lesson.exercises[0])?.id);
  const ex = lesson.exercises.find((e) => e.id === id);
  if (!ex) return <Txt>Bài này không có phần tự code. Bạn đi tiếp nhé.</Txt>;
  return (
    <View style={{ gap: 20 }}>
      {lesson.exercises.length > 1 && (
        <View role="tablist" aria-label="Các bài tập" style={{ flexDirection: 'row', borderBottomWidth: 1, borderColor: c.line, gap: 4 }}>
          {lesson.exercises.map((e, i) => {
            const on = e.id === id;
            return (
              <Pressable
                key={e.id}
                role="tab"
                aria-selected={on}
                aria-label={`Bài ${i + 1}: ${e.title}${e.passed ? ', đã qua' : ''}`}
                onPress={() => setId(e.id)}
                style={(s) => [
                  { flexDirection: 'row', gap: 8, alignItems: 'center', paddingHorizontal: 16, minHeight: 46, borderBottomWidth: 3, marginBottom: -1, borderColor: on ? c.ink : 'transparent' },
                  focusRing(c.mark, (s as { focused?: boolean }).focused),
                ]}
              >
                <Text style={{ fontFamily: on ? font.medium : font.body, fontSize: 16, color: on ? c.ink : c.text }}>Bài {i + 1}</Text>
                {e.passed && <Icon name="check" size={17} width={2.8} color={c.court} />}
              </Pressable>
            );
          })}
        </View>
      )}
      <Pane key={ex.id} ex={ex} lesson={lesson} update={update} />
    </View>
  );
}

function Pane({ ex, lesson, update }: { ex: Exercise; lesson: Lesson; update: LessonUpdate }) {
  const [w, onLayout] = useWidth();
  const side = w >= 860;
  const [code, setCode] = useState(ex.draft ?? ex.starter);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<RunResult | null>(null);
  const [error, setError] = useState('');
  const [hints, setHints] = useState(0);
  const [asking, setAsking] = useState(false);
  const [left, setLeft] = useState<'de' | 'giai'>('de');
  const patch = (p: Partial<Exercise>) => update((l) => ({ ...l, exercises: l.exercises.map((e) => (e.id === ex.id ? { ...e, ...p } : e)) }));

  const { status, change } = useAutosave(async (draft, leaving) => {
    await api.saveDraft(lesson.id, ex.id, draft, leaving);
    patch({ draft });
  });
  const edit = (next: string) => {
    setCode(next);
    change(next);
  };

  const run = async () => {
    if (running) return;
    setRunning(true);
    setError('');
    try {
      const r = await api.run(lesson.id, ex.id, code);
      setResult(r);
      update((l) => ({
        ...l,
        progress: r.progress,
        exercises: l.exercises.map((e) => (e.id === ex.id ? { ...e, attempts: e.attempts + 1, passed: e.passed || r.passed, solutionUnlocked: r.solutionUnlocked } : e)),
      }));
    } catch (e) {
      setResult(null);
      setError(messageOf(e));
    }
    setRunning(false);
  };

  const compile = useMemo(() => (result?.compileError ? parseCompileError(result.compileError, ex.file) : null), [result, ex.file]);
  const badLines = useMemo(() => compile?.flatMap((l) => (l.line ? [l.line] : [])) ?? [], [compile]);

  const brief = (
    <View style={{ gap: 18 }}>
      <View style={{ gap: 4 }}>
        <Txt v="h2">{ex.title}</Txt>
        <Txt v="small" tone="muted">
          Mức {ex.level}: {LEVEL[ex.level] ?? 'Luyện tập'}
        </Txt>
      </View>
      {ex.solutionUnlocked && (
        <Segmented
          label="Đề bài hay lời giải"
          value={left}
          onChange={setLeft}
          options={[
            { value: 'de', label: 'Đề bài' },
            { value: 'giai', label: 'Xem lời giải' },
          ]}
        />
      )}
      {left === 'giai' ? (
        <Solution lesson={lesson} ex={ex} />
      ) : (
        <>
          <Blocks blocks={ex.prompt} nested />
          <View style={{ gap: 10 }}>
            {ex.hints.slice(0, hints).map((h, i) => (
              <Panel key={i} tone="ink">
                <Txt v="small" strong tone="ink">
                  Gợi ý {i + 1}
                </Txt>
                <Txt>
                  <Inline text={h} />
                </Txt>
              </Panel>
            ))}
            {hints < ex.hints.length && <Btn small label={hints === 0 ? 'Mở một gợi ý nhỏ' : `Mở gợi ý ${hints + 1} trên ${ex.hints.length}`} onPress={() => setHints(hints + 1)} style={{ alignSelf: 'flex-start' }} />}
            {!ex.solutionUnlocked && (
              <Txt v="small" tone="muted">
                Lời giải mở ra khi bạn làm đúng, hoặc sau 2 lần chạy.
              </Txt>
            )}
          </View>
        </>
      )}
    </View>
  );

  return (
    <View onLayout={onLayout} style={{ flexDirection: side ? 'row' : 'column', gap: side ? 28 : 24 }}>
      <View style={side ? { flex: 1, minWidth: 0 } : undefined}>{brief}</View>
      <View style={[{ gap: 12 }, side && { flex: 1.35, minWidth: 0 }]}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt v="mono">{ex.file}</Txt>
          <SaveNote status={status} what="nháp" />
        </Row>
        <CodeEditor value={code} onChange={edit} onRun={() => void run()} lang={ex.lang} label={`Code của bạn, file ${ex.file}`} errorLines={badLines} height={side ? 480 : 400} />
        {isWeb && (
          <Txt v="small" tone="muted">
            Tab để thụt dòng. Muốn rời khung code bằng bàn phím: bấm Escape rồi Tab.
          </Txt>
        )}
        <Row>
          <Btn kind={ex.passed ? 'outline' : 'primary'} label={running ? 'Đang chạy...' : 'Chạy bài'} disabled={running} onPress={() => void run()} />
          {isWeb && (
            <Txt v="small" tone="muted">
              hoặc Ctrl+Enter
            </Txt>
          )}
          <View style={{ flexGrow: 1 }} />
          {!asking && <Btn small kind="quiet" label="Làm lại từ đầu" disabled={code === ex.starter} onPress={() => setAsking(true)} />}
        </Row>
        {asking && (
          <Panel tone="red">
            <Txt>Code bạn đang viết sẽ mất, và khung code quay về bản mẫu ban đầu.</Txt>
            <Row>
              <Btn
                small
                tone="red"
                kind="primary"
                label="Xóa và làm lại"
                onPress={() => {
                  edit(ex.starter);
                  setResult(null);
                  setAsking(false);
                }}
              />
              <Btn small label="Giữ code của tôi" onPress={() => setAsking(false)} />
            </Row>
          </Panel>
        )}
        {running ? <Running kind={ex.kind} /> : error ? <InlineError>{error}</InlineError> : result ? <Result r={result} compile={compile} /> : null}
      </View>
    </View>
  );
}

function Running({ kind }: { kind: Exercise['kind'] }) {
  const [s, setS] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setS((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, []);
  return <Loading label={`${RUNNING[kind]}${s >= 3 ? ` Đã ${s} giây.` : ''}`} />;
}

function Result({ r, compile }: { r: RunResult; compile: { line: number | null; text: string }[] | null }) {
  const { c } = useTheme();
  const [log, setLog] = useState(false);
  const ok = r.tests.filter((t) => t.passed).length;
  const head = r.passed
    ? `Qua cả ${r.tests.length} test. Làm tốt lắm.`
    : compile
      ? 'Code chưa biên dịch được. Sửa các chỗ này rồi chạy lại.'
      : r.timedOut
        ? 'Bài chạy quá lâu nên bị dừng. Hãy tìm vòng lặp không thoát, hoặc hai bên đang chờ khóa của nhau.'
        : r.tests.length
          ? `Qua ${ok} trên ${r.tests.length} test. Đọc lời phê của test chưa qua.`
          : 'Bài chưa chạy được. Xem phần in ra bên dưới.';
  return (
    <View style={{ gap: 12 }}>
      <Txt v="h3" tone={r.passed ? 'court' : 'red'} live>
        {head}
      </Txt>
      {compile?.map((l, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 12 }}>
          {l.line !== null && (
            <Txt tone="red" strong style={{ minWidth: 68 }}>
              Dòng {l.line}
            </Txt>
          )}
          <Txt v="mono" style={{ flex: 1, lineHeight: 28 }}>
            {l.text}
          </Txt>
        </View>
      ))}
      {!compile && r.tests.length > 0 && (
        <View role="list" style={{ borderWidth: 1, borderColor: c.line, borderRadius: radius.sheet }}>
          {r.tests.map((t, i) => (
            <View key={i} role="listitem" style={{ flexDirection: 'row', gap: 12, padding: 12, borderTopWidth: i ? 1 : 0, borderColor: c.grid }}>
              <View style={{ width: 22, paddingTop: 3 }}>
                <Icon name={t.passed ? 'check' : 'cross'} size={19} width={2.8} color={t.passed ? c.court : c.red} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Txt style={{ lineHeight: 26 }}>{t.name}</Txt>
                {t.passed ? null : (
                  <Message text={t.message.trim() || 'Test này chưa qua nhưng không có lời giải thích. Mở phần chương trình in ra để xem.'} />
                )}
              </View>
            </View>
          ))}
        </View>
      )}
      {!r.passed && !compile && r.output.trim() ? (
        log || !r.tests.length ? (
          <CodeBlock text={r.output} lang="text" title="Chương trình in ra" />
        ) : (
          <Btn small kind="quiet" label="Xem phần chương trình in ra" onPress={() => setLog(true)} style={{ alignSelf: 'flex-start', marginLeft: -12 }} />
        )
      ) : null}
    </View>
  );
}

/** Lời phê bút đỏ. Các dòng bảng kết quả SQL ("| a | b |") dùng chữ đều nét cho thẳng cột. */
function Message({ text }: { text: string }) {
  return (
    <View>
      {text.split('\n').map((l, i) => (
        <Txt key={i} v={l.startsWith('|') ? 'mono' : 'body'} tone="red" style={{ lineHeight: l.startsWith('|') ? 22 : 26 }}>
          {l}
        </Txt>
      ))}
    </View>
  );
}

function Solution({ lesson, ex }: { lesson: Lesson; ex: Exercise }) {
  const [code, setCode] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    let live = true;
    api.solution(lesson.id, ex.id).then(
      (r) => live && setCode(r.code),
      (e) => live && setError(messageOf(e)),
    );
    return () => {
      live = false;
    };
  }, [lesson.id, ex.id, turn]);
  if (error)
    return (
      <View style={{ gap: 10, alignItems: 'flex-start' }}>
        <InlineError>{error}</InlineError>
        <Btn
          small
          label="Thử lại"
          onPress={() => {
            setError('');
            setTurn((t) => t + 1);
          }}
        />
      </View>
    );
  if (code === null) return <Loading label="Đang lấy lời giải..." />;
  return (
    <View style={{ gap: 12 }}>
      <Txt>So với code của bạn: chỗ nào khác, và vì sao? Đừng chép. Đọc hiểu rồi tự viết lại.</Txt>
      <CodeBlock text={code} lang={ex.lang} title={`Lời giải ${ex.file}`} numbers />
    </View>
  );
}
