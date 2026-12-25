import React, { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Rect, Text as SvgText } from 'react-native-svg';
import { font, useTheme } from '../../theme';
import { Btn, Caption, Panel, Row, Segmented, Txt } from '../../ui';
import { Slider } from '../b/kit';
import { SIZE, VENUES, cellOf, cellSide, cellsToSearch, code, search, type Point } from './geohash-grid.logic.ts';

const START: Point = { x: 3.9, y: 3.5 };
const PX = 320;
const at = (km: number) => (km / SIZE) * PX;
const clamp = (v: number) => Math.round(Math.min(SIZE - 0.1, Math.max(0.1, v)) * 10) / 10;

export function GeohashGrid() {
  const { c } = useTheme();
  const [q, setQ] = useState(START);
  const [precision, setPrecision] = useState(2);
  const [mode, setMode] = useState<'one' | 'nine'>('one');
  const [radius, setRadius] = useState(1);
  const around = mode === 'nine';
  const r = search(q, precision, around, radius);
  const side = cellSide(precision);
  const n = 2 ** precision;
  const mine = code(cellOf(q, precision), precision);
  const move = (dx: number, dy: number) => setQ((p) => ({ x: clamp(p.x + dx), y: clamp(p.y + dy) }));

  const missed = r.missed.map((v) => v.name).join(', ');
  const text = r.missed.length
    ? around
      ? `Vẫn sót ${missed}: bán kính ${radius} km lớn hơn cạnh ô ${side} km, nên 9 ô không phủ hết vòng tròn. Giảm precision.`
      : `Sót ${missed}: sân ở gần nhưng nằm bên kia biên, mã ô khác. Chỉ lọc theo ô của mình là thiếu.`
    : `Không sót. Database chỉ phải đo khoảng cách ${r.candidates}/${VENUES.length} sân ứng viên, rồi giữ ${r.found.length} sân trong ${radius} km.`;

  return (
    <Panel>
      <Segmented label="Cách tìm" value={mode} onChange={setMode} options={[{ value: 'one', label: 'Chỉ ô của mình' }, { value: 'nine', label: 'Ô mình và 8 ô quanh' }]} />
      <Slider label="Precision: số lần chia 4" min={1} max={4} value={precision} onChange={setPrecision} format={(v) => `${v} (cạnh ô ${cellSide(v)} km)`} />
      <Slider label="Bán kính tìm" min={0.4} max={2} step={0.2} value={radius} onChange={setRadius} format={(v) => `${v} km`} />
      <View style={{ width: '100%', maxWidth: 420, alignSelf: 'center' }} accessible accessibilityRole="image" accessibilityLabel={`Bản đồ. Bạn ở ô ${mine}. Tìm thấy ${r.found.map((v) => v.name).join(', ') || 'không sân nào'}. Sót ${missed || 'không sân nào'}.`}>
        <Svg width="100%" viewBox={`0 0 ${PX} ${PX}`} style={{ aspectRatio: 1 }}>
          <Rect x={0} y={0} width={PX} height={PX} fill={c.sheet} stroke={c.line} />
          {cellsToSearch(q, precision, around).map((cell) => (
            <Rect key={`${cell.col}-${cell.row}`} x={at(cell.col * side)} y={at(cell.row * side)} width={at(side)} height={at(side)} fill={c.markSoft} />
          ))}
          {Array.from({ length: n - 1 }, (_, i) => (
            <React.Fragment key={i}>
              <Line x1={at((i + 1) * side)} x2={at((i + 1) * side)} y1={0} y2={PX} stroke={c.line} />
              <Line y1={at((i + 1) * side)} y2={at((i + 1) * side)} x1={0} x2={PX} stroke={c.line} />
            </React.Fragment>
          ))}
          <Rect x={at(cellOf(q, precision).col * side)} y={at(cellOf(q, precision).row * side)} width={at(side)} height={at(side)} fill="none" stroke={c.ink} strokeWidth={2} />
          <Circle cx={at(q.x)} cy={at(q.y)} r={at(radius)} fill="none" stroke={c.muted} strokeDasharray="5 4" />
          {r.rows.map((v) => (
            <React.Fragment key={v.name}>
              {v.missed ? (
                <>
                  <Line x1={at(v.x) - 6} y1={at(v.y) - 6} x2={at(v.x) + 6} y2={at(v.y) + 6} stroke={c.red} strokeWidth={3} />
                  <Line x1={at(v.x) - 6} y1={at(v.y) + 6} x2={at(v.x) + 6} y2={at(v.y) - 6} stroke={c.red} strokeWidth={3} />
                </>
              ) : (
                <Circle cx={at(v.x)} cy={at(v.y)} r={5} fill={v.found ? c.court : c.sheet} stroke={v.found ? c.court : c.muted} strokeWidth={1.5} />
              )}
              <SvgText x={at(v.x) + 8} y={at(v.y) + 4} fontSize={13} fontFamily={font.body} fill={c.text}>{v.name}</SvgText>
            </React.Fragment>
          ))}
          <Rect x={at(q.x) - 5} y={at(q.y) - 5} width={10} height={10} fill={c.ink} />
          <SvgText x={at(q.x)} y={at(q.y) + 19} textAnchor="middle" fontSize={13} fontFamily={font.bold} fill={c.ink}>Bạn</SvgText>
        </Svg>
      </View>
      <Txt v="small" tone="muted">■ bạn, ● tìm thấy, ○ không lấy, ✗ ở gần nhưng bị sót. Ô tô nền là ô được truy vấn, vòng nét đứt là bán kính.</Txt>
      <Row>
        <Btn small label="← Tây" onPress={() => move(-0.4, 0)} />
        <Btn small label="→ Đông" onPress={() => move(0.4, 0)} />
        <Btn small label="↑ Bắc" onPress={() => move(0, -0.4)} />
        <Btn small label="↓ Nam" onPress={() => move(0, 0.4)} />
        <Btn small kind="quiet" label="Làm lại" onPress={() => { setQ(START); setPrecision(2); setMode('one'); setRadius(1); }} />
      </Row>
      <Txt v="mono">{`WHERE cell IN (${cellsToSearch(q, precision, around).map((x) => `'${code(x, precision)}'`).join(', ')})`}</Txt>
      <Caption tone={r.missed.length ? 'red' : 'court'}>{text}</Caption>
      <Txt v="small" tone="muted">
        Đơn giản hóa: bản đồ phẳng 8 × 8 km, ô vuông chia 4 và mã chữ số 0 đến 3. Geohash thật chia 32 mỗi ký tự, ô là hình chữ nhật trên kinh độ, vĩ độ, và khoảng cách dùng công thức haversine hoặc PostGIS.
      </Txt>
    </Panel>
  );
}
