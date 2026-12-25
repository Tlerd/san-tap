import React, { useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '../../theme';
import { Btn, Caption, Panel, Row, Txt } from '../../ui';
import { Slider, Stat, Stats } from '../b/kit';
import { POOL, PROBES, build, estimate, falsePositive, measured, positions } from './bloom-filter.logic.ts';

type Last = { kind: 'add' | 'ask'; key: string } | null;
const pct = (v: number) => `${(v * 100).toFixed(1)}%`;

export function BloomFilter() {
  const { c } = useTheme();
  const [m, setM] = useState(32);
  const [k, setK] = useState(3);
  const [n, setN] = useState(0);
  const [last, setLast] = useState<Last>(null);
  const added = POOL.slice(0, n);
  const f = build(m, k, added);
  const pos = last ? positions(last.key, m, k) : [];
  const fp = falsePositive(f);

  let text = 'Bộ lọc đang rỗng. Thêm vài tên đăng nhập rồi hỏi thử.';
  let tone: 'mark' | 'court' | 'red' = 'mark';
  if (last?.kind === 'add') text = `Thêm "${last.key}": bật các bit ${pos.join(', ')}. Bloom filter không lưu chính chuỗi đó.`;
  else if (last) {
    const zero = pos.find((p) => !f.bits[p]);
    if (zero !== undefined) {
      text = `"${last.key}": bit ${zero} còn 0, nên chắc chắn chưa từng thêm. Khỏi cần hỏi database.`;
      tone = 'court';
    } else if (added.includes(last.key)) text = `"${last.key}": mọi bit ${pos.join(', ')} đều bật, trả lời "có thể có". Tên này đúng là đã thêm.`;
    else {
      text = `False positive: "${last.key}" chưa từng thêm, nhưng các bit ${pos.join(', ')} đã bị tên khác bật. App phải hỏi database để biết thật.`;
      tone = 'red';
    }
  }
  const ask = (key: string) => setLast({ kind: 'ask', key });

  return (
    <Panel>
      <Slider label="m: số bit" min={16} max={64} step={8} value={m} onChange={setM} />
      <Slider label="k: số hàm hash" min={1} max={6} value={k} onChange={setK} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 3 }} accessible accessibilityLabel={`Mảng ${m} bit, ${f.bits.filter(Boolean).length} bit đang bật`}>
        {f.bits.map((b, i) => {
          const on = pos.includes(i);
          return (
            <View key={i} style={{ width: 32, alignItems: 'center', borderWidth: on ? 2.5 : 1, borderColor: on ? c.red : c.line, borderRadius: 3, backgroundColor: b ? c.inkSoft : c.sheet }}>
              <Txt v="mono" strong={!!b}>{String(b)}</Txt>
              <Txt v="small" tone="muted" style={{ fontSize: 10, lineHeight: 12 }}>{`${on ? '▲' : ''}${i}`}</Txt>
            </View>
          );
        })}
      </View>
      <Row>
        <Btn small kind="primary" label={n < POOL.length ? `Thêm "${POOL[n]}"` : 'Đã thêm hết'} disabled={n >= POOL.length} onPress={() => { setLast({ kind: 'add', key: POOL[n] }); setN(n + 1); }} />
        <Btn small label="Tìm một false positive" disabled={!fp} onPress={() => ask(fp!)} />
        <Btn small kind="quiet" label="Làm lại" onPress={() => { setN(0); setLast(null); }} />
      </Row>
      <Txt v="small" strong>Hỏi "tên này có rồi chưa?"</Txt>
      <Row gap={6}>
        {[...POOL.slice(0, 3), ...POOL.slice(-3), 'user7'].map((key) => (
          <Btn key={key} small label={`Hỏi ${key}${added.includes(key) ? ' ✓' : ''}`} onPress={() => ask(key)} />
        ))}
      </Row>
      <Caption tone={tone}>{text}</Caption>
      <Stats>
        <Stat label="Đã thêm (n)" value={String(n)} />
        <Stat label="Sai đo được" value={pct(measured(f))} />
        <Stat label="Công thức ước lượng" value={pct(estimate(m, k, n))} />
      </Stats>
      <Txt v="small" tone="muted">
        {`✓ là tên đã thêm. Sai đo được: hỏi ${PROBES} tên chưa từng thêm rồi đếm số lần "có thể có". Công thức (1 − e^(−kn/m))^k giả định hash rải đều, nên mảng nhỏ thì hai số lệch nhau. Hai hash (FNV-1a) ghép ra k vị trí. Bloom filter thường không xóa được.`}
      </Txt>
    </Panel>
  );
}
