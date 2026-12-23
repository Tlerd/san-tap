import React from 'react';
import { ScrollView, Text, View, type TextStyle } from 'react-native';
import { useWidth } from '@/lib/hooks';
import type { Block, BlockOf } from '@/lib/types';
import { READING_WIDTH, font, useTheme } from '@/theme';
import { Inline, Panel, Txt } from '@/ui';
import { CodeBlock } from './CodeBlock';
import { Demo } from './Demo';
import { Parsons } from './Parsons';
import { Predict } from './Predict';
import { Walk } from './Walk';

const FULL = new Set<Block['type']>(['sim', 'scene', 'walk', 'table', 'code']);

/** Vẽ các khối của bài. `memoryKey` phân biệt các câu đoán giữa các bài. */
export function Blocks({ blocks, memoryKey = '', nested }: { blocks: Block[]; memoryKey?: string; nested?: boolean }) {
  return (
    <View style={{ gap: nested ? 12 : 18 }}>
      {blocks.map((b, i) => (
        <View key={i} style={[{ width: '100%', maxWidth: !nested && !FULL.has(b.type) ? READING_WIDTH : undefined }, !nested && gapBefore(b, i)]}>
          <One b={b} memoryKey={`${memoryKey}/${i}`} />
        </View>
      ))}
    </View>
  );
}

const gapBefore = (b: Block, i: number) => {
  if (!i) return null;
  if (b.type === 'h2') return { marginTop: 26 };
  if (b.type === 'h3') return { marginTop: 12 };
  return ['p', 'ul', 'ol', 'code'].includes(b.type) ? null : { marginVertical: 6 };
};

function One({ b, memoryKey }: { b: Block; memoryKey: string }) {
  const { c } = useTheme();
  switch (b.type) {
    case 'h2':
    case 'h3':
      return (
        <Txt v={b.type}>
          <Inline text={b.text} />
        </Txt>
      );
    case 'p':
      return (
        <Txt>
          <Inline text={b.text} />
        </Txt>
      );
    case 'quote':
      return (
        <View style={{ paddingLeft: 20 }}>
          <Txt style={{ fontFamily: font.light, fontSize: 19, lineHeight: 31 }}>
            <Inline text={b.text} />
          </Txt>
        </View>
      );
    case 'ul':
    case 'ol':
      return <List items={b.items} ordered={b.type === 'ol'} />;
    case 'table':
      return <Table b={b} />;
    case 'code':
      return <CodeBlock text={b.text} lang={b.lang} title={b.title} />;
    case 'predict':
      return <Predict block={b} memoryKey={memoryKey} />;
    case 'sim':
    case 'scene':
      return <Demo kind={b.type} id={b.id} props={b.props} task={b.task} />;
    case 'walk':
      return <Walk block={b} />;
    case 'parsons':
      return <Parsons block={b} />;
    case 'monsport':
      return (
        <Panel style={{ padding: 20, borderColor: c.line }}>
          <View style={{ gap: 2 }}>
            <Txt v="h3">MONSPORT làm thế nào</Txt>
            <Text selectable style={{ fontFamily: font.mono, fontSize: 13, lineHeight: 21, color: c.muted, overflowWrap: 'anywhere' } as TextStyle}>
              {b.path}
            </Text>
          </View>
          <Blocks nested blocks={b.blocks} memoryKey={memoryKey} />
        </Panel>
      );
    case 'pitfall':
      return (
        <Panel style={{ padding: 20, borderColor: c.red }}>
          <Txt v="h3" tone="red">
            Bẫy: <Inline text={b.title} />
          </Txt>
          <Blocks nested blocks={b.blocks} memoryKey={memoryKey} />
        </Panel>
      );
    case 'key':
      return (
        <Panel tone="ink" style={{ padding: 20 }}>
          <Txt v="h3" tone="ink">
            Điều cần nhớ
          </Txt>
          <Blocks nested blocks={b.blocks} memoryKey={memoryKey} />
        </Panel>
      );
    default:
      return null;
  }
}

export function List({ items, ordered }: { items: string[]; ordered?: boolean }) {
  const { c } = useTheme();
  return (
    <View role="list" style={{ gap: 8 }}>
      {items.map((t, i) => (
        <View key={i} role="listitem" style={{ flexDirection: 'row', gap: 10 }}>
          {ordered ? (
            <Text style={{ width: 24, textAlign: 'right', fontFamily: font.medium, fontSize: 16.5, lineHeight: 28, color: c.ink }}>{i + 1}.</Text>
          ) : (
            <View style={{ width: 16, alignItems: 'flex-end' }}>
              <View style={{ width: 7, height: 7, marginTop: 11, backgroundColor: c.ink }} />
            </View>
          )}
          <Txt style={{ flex: 1 }}>
            <Inline text={t} />
          </Txt>
        </View>
      ))}
    </View>
  );
}

function Table({ b }: { b: BlockOf<'table'> }) {
  const { c } = useTheme();
  const [w, onLayout] = useWidth();
  const n = b.header.length;
  // Cột nhiều chữ được rộng hơn, nhưng không cột nào hẹp quá mức đọc được.
  const weight = b.header.map((h, i) => Math.min(60, Math.max(12, h.length, ...b.rows.map((r) => (r[i] ?? '').length))));
  const total = weight.reduce((a, x) => a + x, 0);
  const longest = b.header.map((h, i) => Math.max(h.length, ...b.rows.map((r) => (r[i] ?? '').length)));
  const cap = n <= 3 ? 136 : 160;
  const min = longest.map((x) => Math.max(52, Math.min(cap, x * 9 + 26)));
  const width = Math.max(w, min.reduce((a, x) => a + x, 0));
  const spare = width - min.reduce((a, x) => a + x, 0);
  const cell = (i: number) => ({ width: min[i] + (spare * weight[i]) / total, paddingVertical: 11, paddingHorizontal: 12, borderLeftWidth: i ? 1 : 0, borderColor: c.grid });
  return (
    <View onLayout={onLayout} style={{ borderWidth: 1, borderColor: c.line, borderRadius: 4, overflow: 'hidden', maxWidth: n <= 2 ? READING_WIDTH : undefined }}>
      <ScrollView horizontal>
        <View role="table" style={{ width: Math.max(0, width - 2) }}>
          <View role="row" style={{ flexDirection: 'row', backgroundColor: c.sunken }}>
            {b.header.map((h, i) => (
              <View key={i} role="columnheader" style={cell(i)}>
                <Text style={{ fontFamily: font.medium, fontSize: 15.5, lineHeight: 24, color: c.text }}>
                  <Inline text={h} />
                </Text>
              </View>
            ))}
          </View>
          {b.rows.map((r, j) => (
            <View key={j} role="row" style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: c.grid }}>
              {b.header.map((_, i) => (
                <View key={i} role="cell" style={cell(i)}>
                  <Text style={{ fontFamily: font.body, fontSize: 15.5, lineHeight: 25, color: c.text }}>
                    <Inline text={r[i] ?? ''} />
                  </Text>
                </View>
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
