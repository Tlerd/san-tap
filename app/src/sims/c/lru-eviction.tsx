import React, { useState } from 'react';
import { View } from 'react-native';
import { radius, space, useTheme } from '../../theme';
import { Btn, Caption, Panel, Row, Segmented, Txt } from '../../ui';
import { Controls, Slider, Stat, Stats, useRunner } from '../b/kit';
import { KEYS, SAMPLES, TTL, simulate, type Policy } from './lru-eviction.logic.ts';

const NAMES: Record<Policy, string> = { lru: 'LRU', lfu: 'LFU', ttl: 'Chỉ TTL' };
type Sample = keyof typeof SAMPLES;

export function LruEviction() {
  const { c } = useTheme();
  const [policy, setPolicy] = useState<Policy>('lru');
  const [capacity, setCapacity] = useState(3);
  const [sample, setSample] = useState<Sample>('scan');
  const [s, setS] = useState<{ seq: string[]; at: number }>({ seq: [...SAMPLES.scan.seq], at: 0 });
  const runner = useRunner((n) => setS((x) => ({ ...x, at: Math.min(x.seq.length, x.at + n) })), { done: s.at >= s.seq.length, ms: 900, block: s.seq.length });
  const seen = s.seq.slice(0, s.at);
  const runs = (Object.keys(NAMES) as Policy[]).map((p) => ({ p, ...simulate(p, capacity, seen) }));
  const mine = runs.find((r) => r.p === policy)!;
  const step = mine.steps.at(-1);
  const load = (k: Sample) => {
    runner.pause();
    setSample(k);
    setS({ seq: [...SAMPLES[k].seq], at: 0 });
  };
  const get = (key: string) => {
    runner.pause();
    setS((x) => ({ seq: [...x.seq.slice(0, x.at), key].slice(-60), at: Math.min(60, x.at + 1) }));
  };

  let text = 'Bấm một key để đọc nó, hoặc chạy chuỗi mẫu. Trật thì app đọc database rồi nhét vào cache.';
  if (step) {
    const gone = step.expired.length ? `${step.expired.join(', ')} đã hết TTL nên biến mất. ` : '';
    text =
      gone +
      (step.hit
        ? `GET ${step.key}: trúng.`
        : step.evicted
          ? `GET ${step.key}: trật, cache đầy nên đuổi ${step.evicted} vì nó ${step.why}.`
          : `GET ${step.key}: trật, còn chỗ nên thêm vào.`);
  }

  return (
    <Panel>
      <Segmented label="Cách đuổi key" value={policy} onChange={setPolicy} options={(Object.keys(NAMES) as Policy[]).map((p) => ({ value: p, label: NAMES[p] }))} />
      <Slider label="Cache chứa được" min={2} max={5} value={capacity} onChange={setCapacity} format={(v) => `${v} key`} />
      <Txt v="small" strong>Chuỗi mẫu</Txt>
      <Segmented label="Chuỗi mẫu" value={sample} onChange={load} options={(Object.keys(SAMPLES) as Sample[]).map((k) => ({ value: k, label: SAMPLES[k].label }))} />
      <Txt v="mono">{s.seq.map((k, i) => (i === s.at - 1 ? `[${k}]` : ` ${k} `)).join('')}</Txt>
      <Controls runner={runner} onReset={() => setS((x) => ({ ...x, at: 0 }))} />
      <Row>
        {KEYS.map((k) => (
          <Btn key={k} small label={`GET ${k}`} onPress={() => get(k)} />
        ))}
      </Row>
      <Row style={{ alignItems: 'stretch' }}>
        {Array.from({ length: capacity }, (_, i) => {
          const e = step?.cache[i];
          const now = e?.key === step?.key;
          return (
            <View key={i} style={{ flexGrow: 1, flexBasis: 84, borderWidth: now ? 2.5 : 1, borderStyle: e ? 'solid' : 'dashed', borderColor: now ? c.ink : c.line, borderRadius: radius.control, padding: space.sm }}>
              <Txt v="h3" strong>{e?.key ?? 'trống'}</Txt>
              {e ? <Txt v="small" tone="muted">{policy === 'lru' ? `dùng ${s.at - 1 - e.last} lượt trước` : policy === 'lfu' ? `đã dùng ${e.count} lần` : `còn ${e.expires - s.at + 1}/${TTL[e.key]} lượt`}</Txt> : null}
            </View>
          );
        })}
      </Row>
      <Caption tone={step?.evicted ? 'red' : step?.hit ? 'court' : 'mark'}>{text}</Caption>
      <Txt v="small" strong>Hit ratio trên cùng chuỗi này</Txt>
      <Stats>
        {runs.map((r) => (
          <Stat key={r.p} label={`${NAMES[r.p]}${r.p === policy ? ' (đang xem)' : ''}`} value={s.at ? `${Math.round((r.hits / s.at) * 100)}% (${r.hits}/${s.at})` : 'chưa có'} />
        ))}
      </Stats>
      <Txt v="small" tone="muted">
        Đơn giản hóa: mô phỏng đuổi đúng key tệ nhất. Redis chỉ lấy mẫu vài key (maxmemory-samples, mặc định 5) nên LRU của nó là xấp xỉ. LFU của Redis đếm theo xác suất và cho bộ đếm giảm dần theo thời gian, còn ở đây bộ đếm không giảm. "Chỉ TTL" giống volatile-ttl; TTL tính bằng số lượt đọc.
      </Txt>
    </Panel>
  );
}
