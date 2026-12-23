import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { api } from '@/lib/api';
import { messageOf } from '@/lib/hooks';
import type { Hit } from '@/lib/types';
import { font, radius, useTheme } from '@/theme';
import { Btn, Txt } from '@/ui';
import { InlineError } from './States';
import { lessonsOf, useCatalog } from './catalog';

export function Search({ onClose }: { onClose: () => void }) {
  const { c } = useTheme();
  const [q, setQ] = useState('');
  const [found, setFound] = useState<{ q: string; hits: Hit[] } | null>(null);
  const [error, setError] = useState('');
  const [at, setAt] = useState(0);
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const term = q.trim();

  useEffect(() => {
    if (!term) return;
    let live = true;
    const t = setTimeout(() => {
      api.search(term).then(
        (r) => {
          if (!live) return;
          setFound({ q: term, hits: r.hits ?? [] });
          setAt(0);
          setError('');
        },
        (e) => live && setError(messageOf(e)),
      );
    }, 180);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [term]);

  const { catalog } = useCatalog();
  const ready = new Set(lessonsOf(catalog?.tracks ?? []).filter((l) => l.available).map((l) => l.id));
  const isReady = (h: Hit) => !catalog || ready.has(h.lessonId);
  // Bài mở được đứng trước, bài đang soạn đứng sau.
  const hits = term && found ? [...found.hits.filter(isReady), ...found.hits.filter((h) => !isReady(h))] : [];
  const open = (h?: Hit) => {
    if (!h || !isReady(h)) return;
    onClose();
    router.navigate(`/lesson/${h.lessonId}`);
  };
  const keys = {
    onKeyPress: (e: { nativeEvent: { key: string }; preventDefault: () => void }) => {
      const k = e.nativeEvent.key;
      if (k === 'ArrowDown' || k === 'ArrowUp') {
        e.preventDefault();
        if (hits.length) setAt((i) => (i + (k === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length);
      } else if (k === 'Enter') open(hits[at]);
      else if (k === 'Escape') onClose();
    },
  };

  return (
    <Modal transparent visible animationType="none" onRequestClose={onClose} onShow={() => input.current?.focus()}>
      <View style={{ flex: 1, alignItems: 'center', padding: 16, paddingTop: 64 }}>
        <Pressable aria-label="Đóng tìm kiếm" tabIndex={-1} onPress={onClose} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(20,18,45,0.55)' }} />
        <View style={{ width: '100%', maxWidth: 640, maxHeight: '82%', backgroundColor: c.sheet, borderRadius: radius.sheet, borderWidth: 1, borderColor: c.line, padding: 16, gap: 12 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput
              ref={input}
              autoFocus
              value={q}
              onChangeText={setQ}
              {...(keys as object)}
              accessibilityLabel="Tìm bài học"
              placeholder="Tìm trong mọi bài: khóa, index, cache..."
              placeholderTextColor={c.muted}
              style={{ flex: 1, minWidth: 0, height: 46, paddingHorizontal: 12, borderWidth: 1.5, borderColor: c.line, borderRadius: radius.control, color: c.text, backgroundColor: c.sheet, fontFamily: font.body, fontSize: 17 }}
            />
            <Btn label="Đóng" kind="quiet" onPress={onClose} />
          </View>
          {error ? <InlineError>{error}</InlineError> : null}
          <ScrollView style={{ flexGrow: 0 }}>
            {!term ? (
              <Txt v="small" tone="muted">
                Gõ một từ, có dấu hay không dấu đều được. Mũi tên để chọn, Enter để mở bài.
              </Txt>
            ) : found && !hits.length && !error ? (
              <Txt>Không có bài nào nhắc tới "{found.q}". Thử một từ ngắn hơn.</Txt>
            ) : (
              hits.map((h, i) => (
                <Pressable key={`${h.lessonId}-${i}`} role="link" aria-disabled={!isReady(h)} onPress={() => open(h)} onHoverIn={() => setAt(i)} onFocus={() => setAt(i)} style={{ padding: 12, borderRadius: radius.sheet, backgroundColor: i === at ? c.inkSoft : 'transparent', gap: 2 }}>
                  <Text style={{ fontFamily: font.medium, fontSize: 16, lineHeight: 24, color: isReady(h) ? c.text : c.muted }}>{h.title}</Text>
                  <Text numberOfLines={2} style={{ fontFamily: font.body, fontSize: 14.5, lineHeight: 22, color: c.muted }}>
                    {isReady(h) ? h.snippet || h.track : 'Đang soạn, chưa mở được'}
                  </Text>
                </Pressable>
              ))
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
