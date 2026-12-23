import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, View, useWindowDimensions, type ViewStyle } from 'react-native';
import { isWeb, useKeys } from '@/lib/hooks';
import { useTheme } from '@/theme';
import { Btn, Inline, Row, Txt } from '@/ui';
import { useScenes, useSims } from './registry';
import { Boundary, Loading } from './States';

type Props = { kind: 'sim' | 'scene'; id: string; props?: Record<string, unknown>; task?: string; eager?: boolean };

/** Khung chung cho mô phỏng và cảnh 3D: tên, việc cần thử, nội dung, nút mở to. */
export function Demo({ kind, id, props, task, eager }: Props) {
  const { c } = useTheme();
  const win = useWindowDimensions();
  const box = useRef<React.ComponentRef<typeof View>>(null);
  const [near, setNear] = useState(!!eager || !isWeb);
  const [big, setBig] = useState(false);

  useEffect(() => {
    if (near || !box.current) return;
    const seen = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && setNear(true), { rootMargin: '400px' });
    seen.observe(box.current as unknown as Element);
    return () => seen.disconnect();
  }, [near]);

  // Popover đưa khung lên lớp trên cùng mà không tháo ra lắp lại, nên trạng thái đang chạy còn nguyên.
  useEffect(() => {
    const el = box.current as unknown as HTMLElement | null;
    if (!isWeb || !big || !el) return;
    el.setAttribute('popover', 'manual');
    el.showPopover?.();
    return () => {
      if (el.matches(':popover-open')) el.hidePopover();
      el.removeAttribute('popover');
    };
  }, [big]);
  useKeys((e) => {
    if (big && e.key === 'Escape') setBig(false);
  });

  const sims = useSims(kind === 'sim' && near);
  const scenes = useScenes(kind === 'scene' && near);
  const src = kind === 'sim' ? sims : scenes;
  const def = kind === 'sim' ? sims.value?.find((s) => s.id === id) : scenes.value?.list.find((s) => s.id === id);
  const Sim = kind === 'sim' ? sims.value?.find((s) => s.id === id)?.Component : undefined;
  const Scene = scenes.value?.Scene3D;
  const what = kind === 'sim' ? 'Mô phỏng' : 'Cảnh 3D';
  const hint = task || def?.hint;
  const height = big ? Math.max(320, win.height - 210) : win.width < 600 ? 340 : 440;

  return (
    <View
      ref={box}
      role="region"
      aria-label={def?.title ?? what}
      style={[
        { backgroundColor: c.sheet, borderWidth: 1, borderColor: c.line, borderRadius: 4 },
        big && ({ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none', borderWidth: 0, borderRadius: 0 } as unknown as ViewStyle),
      ]}
    >
      <Row wrap={false} gap={12} style={{ justifyContent: 'space-between', alignItems: 'flex-start', padding: 16, paddingBottom: 12, borderBottomWidth: 1, borderColor: c.grid }}>
        <View style={{ flex: 1, gap: 4 }}>
          <Txt v="h3">{def?.title ?? what}</Txt>
          {hint ? (
            <Txt v="small" style={{ fontSize: 15.5, lineHeight: 25 }}>
              <Inline text={hint} />
            </Txt>
          ) : null}
        </View>
        {isWeb && <Btn small label={big ? 'Thu nhỏ' : 'Mở to'} onPress={() => setBig(!big)} />}
      </Row>
      <Wrap scroll={big}>
        <View style={{ padding: win.width < 600 ? 12 : 16, width: '100%', maxWidth: big ? 1280 : undefined, alignSelf: 'center', minHeight: near && src.value ? undefined : height, justifyContent: 'center' }}>
          {src.error ? (
            <View style={{ gap: 12, alignItems: 'flex-start' }}>
              <Txt tone="red">Không tải được {what.toLowerCase()}. Hãy kiểm tra máy chủ còn chạy không.</Txt>
              <Btn small label="Tải lại" onPress={src.retry} />
            </View>
          ) : !src.value ? (
            <Loading label={`Đang tải ${what.toLowerCase()}...`} />
          ) : !def ? (
            <Txt tone="muted">
              {what} "{id}" đang được soạn. Bạn cứ học tiếp phần chữ, nó không chặn bài.
            </Txt>
          ) : (
            <Boundary what={what}>{Sim ? <Sim props={props} /> : Scene ? <Scene id={id} props={props} height={height} /> : null}</Boundary>
          )}
        </View>
      </Wrap>
    </View>
  );
}

/** Giữ nguyên một cây con ở cả hai cỡ để nội dung không bị tháo ra. */
function Wrap({ scroll, children }: { scroll: boolean; children: React.ReactNode }) {
  return (
    <ScrollView scrollEnabled={scroll} style={scroll ? { flex: 1 } : { flexGrow: 0, flexShrink: 0 }} contentContainerStyle={{ flexGrow: 1 }}>
      {children}
    </ScrollView>
  );
}
