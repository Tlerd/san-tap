import React, { useState } from 'react';
import { Platform, View } from 'react-native';
import { font, radius, space, useTheme } from '../../theme';
import { Btn, Caption, Panel, Row, Segmented, Toggle, Txt } from '../../ui';
import { Slider } from '../b/kit';
import { START, TEMPLATES, axes, css, explain, type Config } from './flex-grid.logic.ts';

// Different sizes, so that alignment has something to show.
const BOXES = [
  { w: 48, h: 34 },
  { w: 72, h: 58 },
  { w: 56, h: 42 },
  { w: 90, h: 34 },
  { w: 48, h: 50 },
];

/** Real CSS on the web: the browser places the boxes, not this code. */
function Stage({ cfg }: { cfg: Config }) {
  const { c } = useTheme();
  if (Platform.OS !== 'web') return <Txt v="small" tone="muted">Bản web mới vẽ được khung CSS thật. Hãy đọc CSS bên dưới.</Txt>;
  const flex = cfg.mode === 'flex';
  const stretch = flex ? cfg.align === 'stretch' : true;
  const box: Record<string, unknown> = {
    display: flex ? 'flex' : 'grid',
    width: cfg.width,
    gap: cfg.gap,
    minHeight: 130,
    ...(flex
      ? { flexDirection: cfg.direction, justifyContent: cfg.justify, alignItems: cfg.align, flexWrap: cfg.wrap ? 'wrap' : 'nowrap', height: cfg.direction === 'column' ? 320 : cfg.wrap ? 220 : 130, alignContent: 'flex-start' }
      : { gridTemplateColumns: TEMPLATES[cfg.template], alignContent: 'start' }),
    outline: `2px dashed ${c.line}`,
    background: c.sunken,
  };
  const column = flex && cfg.direction === 'column';
  return React.createElement(
    'div',
    { style: { overflow: 'auto', padding: 3 } },
    React.createElement(
      'div',
      { style: box },
      BOXES.map((b, i) =>
        React.createElement(
          'div',
          {
            key: i,
            style: {
              // flex: leave the stretched side unset, so that align-items: stretch can act.
              width: !flex ? 'auto' : column && stretch ? 'auto' : b.w,
              height: !flex || (!column && stretch) ? 'auto' : b.h,
              minHeight: 30,
              minWidth: flex ? 24 : 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: c.inkSoft,
              border: `1.5px solid ${c.ink}`,
              borderRadius: 4,
              color: c.text,
              fontFamily: font.medium,
              fontSize: 13,
              boxSizing: 'border-box',
              transition: 'width .2s, height .2s',
            },
          },
          String(i + 1),
        ),
      ),
    ),
  );
}

export function FlexGrid() {
  const { c } = useTheme();
  const [cfg, setCfg] = useState<Config>(START);
  const [changed, setChanged] = useState<keyof Config | 'start'>('start');
  const [room, setRoom] = useState(320);
  const set = <K extends keyof Config>(key: K, value: Config[K]) => {
    setCfg((s) => ({ ...s, [key]: value }));
    setChanged(key);
  };
  const max = Math.max(200, Math.min(560, room - 8));
  const shown = { ...cfg, width: Math.min(cfg.width, max) };
  const a = axes(cfg.direction);
  const opt = <T extends string>(list: T[]) => list.map((v) => ({ value: v, label: v }));

  return (
    <Panel>
      <Segmented label="Kiểu bố cục" value={cfg.mode} onChange={(v) => set('mode', v)} options={opt<Config['mode']>(['flex', 'grid'])} />
      <View onLayout={(e) => setRoom(Math.floor(e.nativeEvent.layout.width))}>
        <Slider label="Chiều rộng khung" min={160} max={max} step={4} value={shown.width} onChange={(v) => set('width', v)} format={(v) => `${v}px`} />
      </View>
      <Stage cfg={shown} />
      {cfg.mode === 'flex' ? <Txt v="small" strong>{`Trục chính (main axis): ${a.main}. Trục phụ (cross axis): ${a.cross}.`}</Txt> : null}
      <Caption>{explain(changed, shown)}</Caption>
      <Slider label="gap" min={0} max={32} step={2} value={cfg.gap} onChange={(v) => set('gap', v)} format={(v) => `${v}px`} />
      {cfg.mode === 'flex' ? (
        <>
          <Txt v="small" strong>flex-direction</Txt>
          <Segmented label="flex-direction" value={cfg.direction} onChange={(v) => set('direction', v)} options={opt<Config['direction']>(['row', 'column'])} />
          <Txt v="small" strong>justify-content</Txt>
          <Segmented label="justify-content" value={cfg.justify} onChange={(v) => set('justify', v)} options={opt<Config['justify']>(['flex-start', 'center', 'flex-end', 'space-between', 'space-around', 'space-evenly'])} />
          <Txt v="small" strong>align-items</Txt>
          <Segmented label="align-items" value={cfg.align} onChange={(v) => set('align', v)} options={opt<Config['align']>(['stretch', 'flex-start', 'center', 'flex-end'])} />
          <Toggle label="flex-wrap: wrap" value={cfg.wrap} onChange={(v) => set('wrap', v)} />
        </>
      ) : (
        <>
          <Txt v="small" strong>grid-template-columns</Txt>
          <Row>
            {TEMPLATES.map((t, i) => (
              <Btn key={t} small kind={i === cfg.template ? 'primary' : 'outline'} a11y={`Cột ${t}${i === cfg.template ? ', đang chọn' : ''}`} label={t.startsWith('repeat') ? 'auto-fit, 90px' : t} onPress={() => set('template', i)} />
            ))}
          </Row>
        </>
      )}
      <View style={{ backgroundColor: c.code, borderRadius: radius.control, padding: space.sm }}>
        <Txt v="mono" style={{ color: c.codeText, fontSize: 12.5 }}>{css(shown)}</Txt>
      </View>
      <Btn small kind="quiet" label="Làm lại" onPress={() => { setCfg(START); setChanged('start'); }} style={{ alignSelf: 'flex-start' }} />
      <Txt v="small" tone="muted">Năm box có kích thước đặt sẵn khác nhau (trong grid thì để cột quyết định bề rộng). Mô phỏng bỏ qua flex-grow, flex-shrink riêng của từng box, align-content và vị trí theo hàng trong grid. Khung flex có chiều cao cố định để thấy trục phụ.</Txt>
    </Panel>
  );
}
