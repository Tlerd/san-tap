import React, { useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '../../theme';
import { Btn, Caption, Meter, Panel, Row, Txt } from '../../ui';
import { Controls, Stat, Stats, useRunner, Slider } from './kit';
import { advance, create, edgeBurst, send, windowMs, type Config, type State } from './token-bucket.logic.ts';

export function TokenBucket() {
  const { c } = useTheme();
  const [rate, setRate] = useState(2);
  const [burst, setBurst] = useState(10);
  const cfg: Config = { rate, burst };
  const [s, setS] = useState<State>(() => create(cfg));
  const [note, setNote] = useState<'start' | 'sent' | 'waited' | 'edge'>('start');
  const runner = useRunner(
    (n) => {
      setS((x) => advance(x, cfg, 200 * n));
      setNote('waited');
    },
    { ms: 200, block: 5, done: s.now >= 120_000 },
  );
  const reset = (next: Config = cfg) => {
    runner.pause();
    setS(create(next));
    setNote('start');
  };
  const fire = (n: number) => {
    setS((x) => send(x, cfg, n));
    setNote('sent');
  };
  const last = s.last;
  const resetsIn = (s.windowStart + windowMs(cfg) - s.now) / 1000;

  let text = 'Gửi vài request, chờ, rồi gửi tiếp. Cả hai bộ giới hạn nhận cùng một chuỗi request.';
  if (note === 'edge' && last) text = `Bắn ${burst} request trước và ${burst} request sau mép cửa sổ, cách nhau 0,2s. Fixed window cho qua ${last.windowOk}, token bucket chỉ ${last.bucketOk}.`;
  else if (note === 'sent' && last)
    text =
      `Token bucket nhận ${last.bucketOk}/${last.sent}, fixed window nhận ${last.windowOk}/${last.sent}.` +
      (last.bucketRetry ? ` Bucket hết token: trả 429 kèm Retry-After: ${last.bucketRetry}.` : ' Bucket còn token nên cho qua cả đợt.');
  else if (note === 'waited') text = `Đã tới giây ${(s.now / 1000).toFixed(1)}. Bucket được nạp đều ${rate} token mỗi giây, còn cửa sổ chỉ xóa bộ đếm khi sang cửa sổ mới.`;

  return (
    <Panel>
      <Slider label="Tốc độ nạp (ví dụ)" min={1} max={10} value={rate} onChange={(v) => { setRate(v); reset({ rate: v, burst }); }} format={(v) => `${v} token/s`} />
      <Slider label="Burst: sức chứa của bucket" min={1} max={20} value={burst} onChange={(v) => { setBurst(v); reset({ rate, burst: v }); }} />
      <Txt v="small" strong>{`Token bucket: còn ${s.tokens.toFixed(1)} / ${burst}`}</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
        {Array.from({ length: burst }, (_, i) => (
          <View key={i} style={{ width: 16, height: 16, borderRadius: 8, borderWidth: 1.5, borderColor: c.court, backgroundColor: i < Math.floor(s.tokens + 1e-9) ? c.court : 'transparent' }} />
        ))}
      </View>
      <Txt v="small" strong>{`Fixed window ${(windowMs(cfg) / 1000).toFixed(1)}s: đã dùng ${s.windowCount} / ${burst}, xóa sau ${resetsIn.toFixed(1)}s`}</Txt>
      <Row wrap={false}>
        <Meter label="Bộ đếm cửa sổ" tone="ink" value={s.windowCount / burst} />
      </Row>
      <Row>
        <Btn small label="Gửi 1" onPress={() => fire(1)} />
        <Btn small label="Gửi 10" onPress={() => fire(10)} />
        <Btn small label="Bắn ở mép cửa sổ" onPress={() => { runner.pause(); setS((x) => edgeBurst(x, cfg)); setNote('edge'); }} />
      </Row>
      <Controls runner={runner} onReset={() => reset()} stepLabel="Chờ 0,2s" />
      <Stats>
        <Stat label="Bucket: nhận / từ chối" value={`${s.log.filter((l) => l.bucket).length} / ${s.log.filter((l) => !l.bucket).length}`} />
        <Stat label="Window: nhận / từ chối" value={`${s.log.filter((l) => l.window).length} / ${s.log.filter((l) => !l.window).length}`} />
        <Stat label="Retry-After của bucket" value={last?.bucketRetry ? `${last.bucketRetry}s` : 'không có'} />
        <Stat label="Retry-After của window" value={last?.windowRetry ? `${last.windowRetry}s` : 'không có'} />
      </Stats>
      <Caption>{text}</Caption>
    </Panel>
  );
}
