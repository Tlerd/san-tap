import React, { useState } from 'react';
import { View } from 'react-native';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';
import { font, useTheme } from '../../theme';
import { Btn, Caption, Chip, Panel, Row, Toggle, Txt } from '../../ui';
import { Stat, Stats } from '../b/kit';
import { CONTROLS, ELEMENTS, STRIDE, level, residual, threatsFor, total, type ControlId, type On } from './threat-dfd.logic.ts';

const W = 340;
const BOX: Record<string, { x: number; y: number; label: string }> = {
  browser: { x: 4, y: 82, label: 'Trình duyệt' },
  api: { x: 128, y: 82, label: 'API đặt sân' },
  db: { x: 252, y: 26, label: 'Database' },
  store: { x: 252, y: 140, label: 'Kho file' },
  pay: { x: 128, y: 192, label: 'Thanh toán' },
};
const FLOWS: Record<string, [number, number, number, number]> = {
  'f-web': [88, 102, 128, 102],
  'f-db': [212, 94, 252, 46],
  'f-store': [212, 110, 252, 160],
  'f-pay': [170, 122, 170, 192],
};

export function ThreatDfd() {
  const { c } = useTheme();
  const [pick, setPick] = useState<string>('api');
  const [on, setOn] = useState<On>({});
  const [last, setLast] = useState<ControlId | null>(null);
  const el = ELEMENTS.find((e) => e.id === pick)!;
  const list = threatsFor(pick);
  const all = total(on);
  const worst = [...list].sort((a, b) => residual(b, on).score - residual(a, on).score)[0];
  const lastControl = CONTROLS.find((k) => k.id === last);
  const touched = last ? list.filter((x) => x.controls.some((k) => k.id === last)).length : 0;
  const label = { fontFamily: font.body, fontSize: 11, fill: c.text };

  return (
    <Panel>
      <Svg width="100%" viewBox={`0 0 ${W} 236`} style={{ aspectRatio: W / 236, maxWidth: 520 }} accessibilityLabel={`Sơ đồ luồng dữ liệu, đang chọn ${el.name}`}>
        <Line x1={108} x2={108} y1={6} y2={230} stroke={c.red} strokeDasharray="6 4" />
        <SvgText x={104} y={14} textAnchor="end" {...label} fill={c.red}>internet</SvgText>
        <Line x1={232} x2={232} y1={6} y2={230} stroke={c.red} strokeDasharray="6 4" />
        <SvgText x={236} y={14} {...label} fill={c.red}>vùng dữ liệu</SvgText>
        <Line x1={112} x2={228} y1={160} y2={160} stroke={c.red} strokeDasharray="6 4" />
        <SvgText x={162} y={174} textAnchor="end" {...label} fill={c.red}>bên thứ ba</SvgText>
        {Object.entries(FLOWS).map(([id, [x1, y1, x2, y2]]) => (
          <Line key={id} x1={x1} y1={y1} x2={x2} y2={y2} stroke={pick === id ? c.ink : c.muted} strokeWidth={pick === id ? 5 : 1.5} />
        ))}
        {Object.entries(BOX).map(([id, b]) => (
          <React.Fragment key={id}>
            <Rect x={b.x} y={b.y} width={84} height={40} rx={id === 'api' ? 20 : 3} fill={pick === id ? c.inkSoft : c.sheet} stroke={pick === id ? c.ink : c.line} strokeWidth={pick === id ? 3 : 1.5} />
            <SvgText x={b.x + 42} y={b.y + 24} textAnchor="middle" {...label}>{b.label}</SvgText>
          </React.Fragment>
        ))}
      </Svg>
      <Txt v="small" tone="muted">Nét đứt đỏ là ranh giới tin cậy: dữ liệu đi qua đó phải được kiểm lại.</Txt>
      <Row gap={6}>
        {ELEMENTS.map((e) => (
          <Btn key={e.id} small kind={pick === e.id ? 'primary' : 'outline'} label={e.name} onPress={() => setPick(e.id)} />
        ))}
      </Row>
      <Txt strong>{`${el.name} (${el.type}): ${list.length} câu hỏi STRIDE`}</Txt>
      {list.map((x) => {
        const r = residual(x, on);
        const lv = level(r.score);
        return (
          <View key={x.letter} style={{ borderLeftWidth: lv === 'cao' ? 5 : 2, borderLeftColor: lv === 'cao' ? c.red : lv === 'vừa' ? c.mark : c.court, paddingLeft: 8, gap: 2 }}>
            <Row>
              <Txt v="small" strong>{STRIDE[x.letter].name}</Txt>
              <Chip label={`rủi ro ${lv}: ${r.likelihood} x ${r.impact} = ${r.score}`} tone={lv === 'cao' ? 'red' : lv === 'vừa' ? 'mark' : 'court'} />
            </Row>
            <Txt v="small" tone="muted">{STRIDE[x.letter].question}</Txt>
            <Txt v="small">{x.text}</Txt>
          </View>
        );
      })}
      <Txt strong>Bật biện pháp</Txt>
      <View>
        {CONTROLS.map((k) => (
          <Toggle key={k.id} label={k.label} value={!!on[k.id]} onChange={(v) => { setOn({ ...on, [k.id]: v }); setLast(k.id); }} />
        ))}
      </View>
      <Btn small kind="quiet" label="Tắt hết biện pháp" onPress={() => { setOn({}); setLast(null); }} />
      <Stats>
        <Stat label="Mối đe dọa mức cao, cả mô hình" value={`${all.high} / ${all.count}`} tone={all.high ? 'red' : 'court'} />
        <Stat label="Tổng điểm rủi ro còn lại" value={String(all.sum)} />
      </Stats>
      <Caption>
        {lastControl
          ? `"${lastControl.label}" đang ${on[lastControl.id] ? 'bật' : 'tắt'}. Ở phần tử đang chọn, nó liên quan ${touched} mối đe dọa. ${touched ? 'Nó hạ khả năng xảy ra hoặc mức thiệt hại, không xóa được rủi ro.' : 'Biện pháp đặt sai chỗ thì không giảm gì ở đây.'}`
          : `Rủi ro lớn nhất ở ${el.name}: ${worst.text} Điểm = khả năng x thiệt hại, thang 1 đến 3 chỉ là ví dụ.`}
      </Caption>
    </Panel>
  );
}
