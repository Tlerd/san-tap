import React, { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { highlight } from '@/lib/highlight';
import { isWeb } from '@/lib/hooks';
import { checkLines, move, shuffleLines } from '@/lib/parsons';
import type { BlockOf } from '@/lib/types';
import { font, radius, useTheme } from '@/theme';
import { Btn, Inline, Panel, Row, Txt, focusRing } from '@/ui';
import { CodeLine } from './CodeBlock';
import { Icon } from './Icon';

type ViewRef = React.ComponentRef<typeof View>;

type LineProps = {
  text: string;
  lang: string;
  at: number;
  count: number;
  mark: boolean | null;
  onMove: (to: number) => void;
  onDragStart: () => void;
  onDragOver: () => void;
  onDragEnd: () => void;
  btnRef: (dir: 'up' | 'down', el: ViewRef | null) => void;
};

function Line({ text, lang, at, count, mark, onMove, onDragStart, onDragOver, onDragEnd, btnRef }: LineProps) {
  const { c } = useTheme();
  const box = useRef<ViewRef>(null);
  const drag = useRef({ onDragStart, onDragOver, onDragEnd });
  useEffect(() => {
    drag.current = { onDragStart, onDragOver, onDragEnd };
  });
  useEffect(() => {
    if (!isWeb || !box.current) return;
    const el = box.current as unknown as HTMLElement;
    el.draggable = true;
    const start = (e: DragEvent) => {
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', '');
      }
      drag.current.onDragStart();
    };
    const over = (e: DragEvent) => {
      e.preventDefault();
      drag.current.onDragOver();
    };
    const drop = (e: DragEvent) => e.preventDefault();
    const end = () => drag.current.onDragEnd();
    el.addEventListener('dragstart', start);
    el.addEventListener('dragover', over);
    el.addEventListener('drop', drop);
    el.addEventListener('dragend', end);
    return () => {
      el.removeEventListener('dragstart', start);
      el.removeEventListener('dragover', over);
      el.removeEventListener('drop', drop);
      el.removeEventListener('dragend', end);
    };
  }, []);
  const arrow = (dir: 'up' | 'down', to: number) => {
    const off = to < 0 || to >= count;
    return (
      <Pressable
        ref={(el) => btnRef(dir, el)}
        role="button"
        aria-label={`Đưa dòng ${at + 1} ${dir === 'up' ? 'lên' : 'xuống'}: ${text.trim()}`}
        aria-disabled={off}
        onPress={() => !off && onMove(to)}
        style={(s) => [{ width: 36, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radius.control, opacity: off ? 0.35 : 1 }, focusRing(c.mark, (s as { focused?: boolean }).focused)]}
      >
        <Icon name={dir} size={18} color={c.codeText} />
      </Pressable>
    );
  };
  return (
    <View
      ref={box}
      role="listitem"
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 10, paddingRight: 4, minHeight: 46, backgroundColor: c.code, borderRadius: radius.sheet, borderWidth: 2, borderColor: mark === null ? c.code : mark ? '#5CD0A8' : '#FF8A98', ...(isWeb ? ({ cursor: 'grab' } as object) : null) }}
    >
      <View style={{ width: 22, alignItems: 'center' }}>
        {mark === null ? <Text style={{ fontFamily: font.body, fontSize: 13, color: '#A9A5C9' }}>{at + 1}</Text> : <Icon name={mark ? 'check' : 'cross'} size={17} width={3} color={mark ? '#5CD0A8' : '#FF8A98'} />}
      </View>
      <View style={{ flex: 1, minWidth: 0, paddingVertical: 8, ...(isWeb ? ({ overflowWrap: 'anywhere' } as object) : null) }} aria-label={mark === null ? undefined : `${text.trim()}: ${mark ? 'đúng thứ tự' : 'sai chỗ'}`}>
        <View style={{ paddingLeft: (/^\t*/.exec(text)?.[0].length ?? 0) * 22 }}>
          <CodeLine wrap tokens={highlight(text.trim(), lang)[0]} />
        </View>
      </View>
      {arrow('up', at - 1)}
      {arrow('down', at + 1)}
    </View>
  );
}

export function Parsons({ block }: { block: BlockOf<'parsons'> }) {
  const [order, setOrder] = useState(() => shuffleLines(block.lines));
  const [checked, setChecked] = useState<{ ok: boolean[]; solved: boolean } | null>(null);
  const dragging = useRef<number | null>(null);
  const buttons = useRef(new Map<string, ViewRef | null>());
  const refocus = useRef<{ id: number; dir: 'up' | 'down' } | null>(null);

  useEffect(() => {
    const f = refocus.current;
    refocus.current = null;
    if (f) buttons.current.get(`${f.id}-${f.dir}`)?.focus();
  }, [order]);

  const place = (from: number, to: number) => {
    setChecked(null);
    setOrder((o) => move(o, from, to));
  };
  const wrong = checked?.ok.filter((x) => !x).length ?? 0;
  return (
    <Panel style={{ padding: 20, gap: 16 }}>
      <Txt v="h3">
        <Inline text={block.prompt} />
      </Txt>
      <Txt v="small" tone="muted">
        {isWeb ? 'Kéo dòng tới chỗ đúng, hoặc dùng nút lên xuống.' : 'Dùng nút lên xuống để đổi chỗ.'}
      </Txt>
      <View role="list" style={{ gap: 6 }}>
        {order.map((id, at) => (
          <Line
            key={id}
            text={block.lines[id]}
            lang={block.lang}
            at={at}
            count={order.length}
            mark={checked ? checked.ok[at] : null}
            onMove={(to) => {
              refocus.current = { id, dir: to < at ? 'up' : 'down' };
              place(at, to);
            }}
            onDragStart={() => (dragging.current = id)}
            onDragOver={() => {
              const from = dragging.current === null ? -1 : order.indexOf(dragging.current);
              if (from >= 0 && from !== at) place(from, at);
            }}
            onDragEnd={() => (dragging.current = null)}
            btnRef={(dir, el) => void buttons.current.set(`${id}-${dir}`, el)}
          />
        ))}
      </View>
      <Row>
        <Btn label="Kiểm tra thứ tự" kind={checked?.solved ? 'outline' : 'primary'} onPress={() => setChecked(checkLines(block.lines, order))} />
        <Btn
          label="Xáo lại"
          kind="quiet"
          onPress={() => {
            setChecked(null);
            setOrder(shuffleLines(block.lines));
          }}
        />
      </Row>
      {checked ? (
        <Txt tone={checked.solved ? 'court' : 'red'} live>
          {checked.solved ? 'Đúng thứ tự rồi. Thử nói thành lời vì sao mỗi dòng phải đứng sau dòng trước nó.' : `${wrong} dòng có dấu gạch chéo đang sai chỗ. Các dòng còn lại đã đúng thứ tự với nhau.`}
        </Txt>
      ) : null}
    </Panel>
  );
}
