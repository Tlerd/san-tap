import React, { useMemo, useState } from 'react';
import { Caption, Panel, Segmented, Txt } from '../../ui';
import { Chart, Controls, Stat, Stats, useCursor, Slider } from './kit';
import { HORIZON_S, JITTER, QUERY_S, TTL_S, dbLoad, simulate, summary, type Mode } from './cache-stampede.logic.ts';

export function CacheStampede() {
  const [mode, setMode] = useState<Mode>('plain');
  const [keys, setKeys] = useState<'1' | '100'>('1');
  const [qps, setQps] = useState(1000);
  const [hit, setHit] = useState(95);
  const totalQps = keys === '1' ? 500 : 1000;
  const run = useMemo(() => simulate({ mode, keys: Number(keys), totalQps }), [mode, keys, totalQps]);
  const { at, runner, reset } = useCursor(HORIZON_S, mode + keys, 300);
  const shown = run.slice(0, at);
  const sum = summary(shown);
  const now = shown[at - 1];

  let text = `Cache được nạp ở giây 0 với TTL ${TTL_S}s, mỗi lần đọc database mất ${QUERY_S}s. Bấm "Chạy".`;
  if (now && now.db === 0) text = sum.db === 0 ? 'Mọi request trúng cache, database rảnh.' : 'Cache đã đầy lại nên database lại rảnh.';
  else if (now)
    text = {
      plain: `Key hết hạn và mọi request trong lúc nạp đều tự xuống database: ${now.db} query trong một giây.`,
      'single-flight': `Mỗi key chỉ một request được xuống database, số còn lại chờ kết quả của nó: ${now.db} query.`,
      jitter: keys === '1' ? `Jitter chỉ đổi thời điểm hết hạn. Một key nóng vẫn bị cả đám đọc đập vào: ${now.db} query.` : `TTL lệch nhau ±${JITTER * 100}% nên các key hết hạn rải rác: giây này ${now.db} query.`,
      swr: `Người đọc nhận ngay bản cũ, chỉ một lượt làm mới chạy nền cho mỗi key: ${now.db} query. Đổi lại dữ liệu cũ thêm một chút.`,
    }[mode];

  return (
    <Panel>
      <Segmented label="Cách xử lý khi hết hạn" value={mode} onChange={setMode} options={[{ value: 'plain', label: 'Cache-aside thường' }, { value: 'single-flight', label: 'Single-flight' }, { value: 'jitter', label: 'TTL jitter' }, { value: 'swr', label: 'Stale-while-revalidate' }]} />
      <Segmented label="Số key" value={keys} onChange={setKeys} options={[{ value: '1', label: '1 key nóng, 500 req/s' }, { value: '100', label: '100 key, 1000 req/s' }]} />
      <Chart length={HORIZON_S} unit="query/s" xLabel={`giây 0 tới ${HORIZON_S}`} yMax={(keys === '1' ? 500 : 1000) * 1.1} series={[{ label: 'query vào database mỗi giây', tone: 'red', values: shown.map((s) => s.db) }]} />
      <Stats>
        <Stat label="Đỉnh query/s" value={String(sum.peak)} />
        <Stat label="Tổng query" value={String(sum.db)} />
        <Stat label="Hit ratio" value={`${(sum.hitRatio * 100).toFixed(1)}%`} />
      </Stats>
      <Controls runner={runner} onReset={reset} stepLabel="+1 giây" />
      <Caption>{text}</Caption>
      <Txt v="small" strong>Tính tải còn lại cho database (ví dụ)</Txt>
      <Slider label="Tổng request đọc" min={100} max={20000} step={100} value={qps} onChange={setQps} format={(v) => `${v} req/s`} />
      <Slider label="Hit ratio" min={0} max={100} value={hit} onChange={setHit} format={(v) => `${v}%`} />
      <Caption tone="ink">{`Database nhận ${qps} × (1 − ${hit}%) = ${Math.round(dbLoad(qps, hit / 100))} query/s. Hit ratio tụt 5 điểm thì con số này là ${Math.round(dbLoad(qps, Math.max(0, hit - 5) / 100))}.`}</Caption>
    </Panel>
  );
}
