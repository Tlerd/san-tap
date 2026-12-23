import React, { useState } from 'react';
import { View } from 'react-native';
import { Btn, Caption, Panel, Row, Txt } from '../../ui';
import { useTheme } from '../../theme';
import { Bar, Range } from './kit';
import { LEVELS, SSD_OVER_RAM, compose, humanTime, judgeGuess, logFraction, realTime, type Counts, type LevelId } from './latency-ladder.logic';

const COUNTS = [0, 1, 2, 3, 5, 10, 20, 50, 100, 1000, 10000];
const START: Counts = { ram: 1000, ssd: 10, dc: 3 };

export default function LatencyLadder() {
  const { c } = useTheme();
  const [exp, setExp] = useState(1);
  const [revealed, setRevealed] = useState(false);
  const [counts, setCounts] = useState<Counts>(START);
  const times = Math.round(10 ** exp);
  const verdict = judgeGuess(times);
  const sum = compose(counts);
  const bump = (id: LevelId, d: number) => {
    const at = COUNTS.indexOf(counts[id] ?? 0);
    setCounts({ ...counts, [id]: COUNTS[Math.max(0, Math.min(COUNTS.length - 1, at + d))] });
  };

  return (
    <View style={{ gap: 12 }}>
      <Panel>
        <Txt strong>Đoán trước: một lần đọc SSD lâu gấp bao nhiêu lần một lần đọc RAM?</Txt>
        <Range label="Bạn đoán" value={exp} min={0} max={6} step={0.1} onChange={setExp} format={() => `${times.toLocaleString('vi-VN')} lần`} />
        <Row>
          <Btn kind="primary" label="Mở đáp án" onPress={() => setRevealed(true)} disabled={revealed} />
          <Btn kind="quiet" label="Đặt lại" onPress={() => (setRevealed(false), setExp(1), setCounts(START))} />
        </Row>
      </Panel>
      <Caption tone={!revealed ? 'mark' : verdict === 'dung' ? 'court' : 'red'}>
        {!revealed
          ? 'Chọn một con số rồi mở đáp án. Đoán sai cũng giúp nhớ lâu hơn.'
          : `Khoảng ${SSD_OVER_RAM.toLocaleString('vi-VN')} lần. ${verdict === 'dung' ? 'Bạn đoán đúng tầm.' : verdict === 'thap' ? 'Bạn đoán thấp quá.' : 'Bạn đoán cao quá.'} Vì thế dữ liệu hay đọc nên nằm trong RAM.`}
      </Caption>
      {revealed && (
        <Panel>
          <Txt strong>Thang độ trễ (số ví dụ, thanh theo thang log)</Txt>
          {LEVELS.map((l) => (
            <Bar key={l.id} label={l.name} value={`${realTime(l.ns)} · như ${humanTime(l.ns)}`} fraction={logFraction(l.ns)} />
          ))}
          <Txt v="small" tone="muted">
            Cột "như …" giả sử 1 ns dài bằng 1 giây. Thang log: mỗi đoạn bằng nhau là gấp 10 lần.
          </Txt>
        </Panel>
      )}
      <Panel>
        <Txt strong>Ghép một request</Txt>
        {LEVELS.map((l) => (
          <Row key={l.id} wrap={false}>
            <Txt v="small" style={{ flex: 1 }}>
              {l.name}
            </Txt>
            <Btn small a11y={`Bớt ${l.name}`} label="−" onPress={() => bump(l.id, -1)} disabled={!counts[l.id]} />
            <Txt v="mono" style={{ minWidth: 46, textAlign: 'center' }}>
              {counts[l.id] ?? 0}
            </Txt>
            <Btn small a11y={`Thêm ${l.name}`} label="+" onPress={() => bump(l.id, 1)} disabled={counts[l.id] === 10000} />
          </Row>
        ))}
        <Txt strong>
          Tổng: {realTime(sum.total)} (như {humanTime(sum.total)})
        </Txt>
        {sum.parts.map((p) => (
          <Bar key={p.id} label={`${p.id === sum.dominant?.id ? '★ ' : ''}${p.name} ×${p.count}`} value={`${realTime(p.ns)} · ${Math.round(p.share * 100)}%`} fraction={p.share} strong={p.id === sum.dominant?.id} color={p.id === sum.dominant?.id ? c.red : c.ink} />
        ))}
      </Panel>
      <Caption>
        {sum.dominant
          ? `${sum.dominant.name} (★) chiếm ${Math.round(sum.dominant.share * 100)}% thời gian. Muốn nhanh hơn thì bớt chính nó, tối ưu phần còn lại gần như vô ích.`
          : 'Request trống. Bấm + để thêm thao tác.'}
      </Caption>
    </View>
  );
}
