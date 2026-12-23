import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { List } from '@/components/Blocks';
import { Icon } from '@/components/Icon';
import { SaveNote } from '@/components/States';
import { useCatalog, lessonsOf } from '@/components/catalog';
import { api } from '@/lib/api';
import { useAutosave } from '@/lib/hooks';
import type { Lesson, StageId } from '@/lib/types';
import { font, radius, useTheme } from '@/theme';
import { Btn, Inline, Panel, Row, Txt, focusRing } from '@/ui';
import { NOTE_MIN, STAGES, type LessonUpdate } from './stages';

const ASKS = ['Không có nó thì hỏng chuyện gì?', 'Nó hoạt động thế nào?', 'Khi nào không nên dùng?'];

export function ExplainStage({ lesson, update, onGo }: { lesson: Lesson; update: LessonUpdate; onGo: (s: StageId) => void }) {
  const { c } = useTheme();
  const { catalog } = useCatalog();
  const [text, setText] = useState(lesson.note);
  const [ticked, setTicked] = useState<Set<number>>(new Set());
  const { status, change, flush } = useAutosave(async (note, leaving) => {
    const progress = await api.saveNote(lesson.id, note, leaving);
    update((l) => ({ ...l, note, progress }));
  });
  const count = [...text.trim()].length;
  const enough = count >= NOTE_MIN;
  const left = STAGES.filter((s) => !lesson.progress.stages[s.id]);
  const next = lesson.next && lessonsOf(catalog?.tracks ?? []).find((l) => l.id === lesson.next?.id && l.available);

  return (
    <View style={{ gap: 24, maxWidth: 720 }}>
      <View style={{ gap: 10 }}>
        <Txt v="h2">Giải thích lại cho một người bạn chưa biết gì</Txt>
        <Txt>Viết như đang nói, đừng chép lại bài. Chỗ nào bạn viết không ra, đó là chỗ cần đọc lại. Hãy trả lời ba câu:</Txt>
        <List ordered items={ASKS} />
      </View>
      <View style={{ gap: 8 }}>
        <TextInput
          multiline
          value={text}
          onChangeText={(t) => {
            setText(t);
            change(t);
          }}
          onBlur={() => void flush()}
          accessibilityLabel="Lời giải thích của bạn"
          placeholder="Ví dụ: Bạn tưởng tượng hai người cùng gọi đặt một sân..."
          placeholderTextColor={c.muted}
          textAlignVertical="top"
          style={{ minHeight: 260, padding: 16, borderWidth: 1.5, borderColor: c.line, borderRadius: radius.sheet, backgroundColor: c.sheet, color: c.text, fontFamily: font.body, fontSize: 16.5, lineHeight: 29 }}
        />
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt v="small" tone={enough ? 'court' : 'muted'}>
            {enough ? `${count} ký tự, đủ rồi` : `${count} trên ${NOTE_MIN} ký tự`}
          </Txt>
          <SaveNote status={status} what="lời giải thích" />
        </Row>
      </View>
      {enough && lesson.goals.length > 0 && (
        <Panel style={{ padding: 20, borderColor: c.line }}>
          <Txt v="h3">So lại với mục tiêu của bài</Txt>
          <Txt v="small" tone="muted">
            Đánh dấu những điều bạn làm được mà không nhìn lại bài. Còn điều nào trống thì viết thêm vào lời giải thích.
          </Txt>
          {lesson.goals.map((g, i) => {
            const on = ticked.has(i);
            return (
              <Pressable
                key={i}
                role="checkbox"
                aria-checked={on}
                onPress={() =>
                  setTicked((s) => {
                    const n = new Set(s);
                    if (!n.delete(i)) n.add(i);
                    return n;
                  })
                }
                style={(s) => [{ flexDirection: 'row', gap: 12, paddingVertical: 6, borderRadius: 4 }, focusRing(c.mark, (s as { focused?: boolean }).focused)]}
              >
                <View style={{ width: 22, height: 22, marginTop: 3, borderRadius: 4, borderWidth: 1.5, borderColor: on ? c.court : c.muted, backgroundColor: on ? c.court : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{on && <Icon name="check" size={14} width={3} color={c.sheet} />}</View>
                <Txt style={{ flex: 1 }}>
                  <Inline text={g} />
                </Txt>
              </Pressable>
            );
          })}
        </Panel>
      )}
      <View style={{ gap: 14, alignItems: 'flex-start', borderTopWidth: 1, borderColor: c.grid, paddingTop: 24 }}>
        {left.length === 0 ? (
          <Txt v="h3" tone="court" live>
            Bạn đã học xong bài này. Thẻ của bài sẽ quay lại ở mục Ôn tập đúng lúc bạn sắp quên.
          </Txt>
        ) : (
          <View style={{ gap: 8 }}>
            <Txt>Bài này còn {left.length} phần chưa xong:</Txt>
            <Row>
              {left.map((s) => (
                <Btn key={s.id} small label={s.name} a11y={`Mở phần ${s.name}`} onPress={() => onGo(s.id)} />
              ))}
            </Row>
          </View>
        )}
        <Row>
          {next && <Btn kind="primary" label="Mở bài tiếp theo" a11y={`Mở bài tiếp theo: ${next.title}`} onPress={() => router.navigate(`/lesson/${next.id}`)} />}
          <Btn kind={next ? 'outline' : 'primary'} label="Về lộ trình" onPress={() => router.navigate('/')} />
        </Row>
        {next ? (
          <Txt v="small" tone="muted">
            Bài tiếp theo: {next.title}
          </Txt>
        ) : null}
      </View>
    </View>
  );
}
