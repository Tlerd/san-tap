import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Caption, Meter, Panel, Row, Txt } from '../../ui';
import { Slider } from '../b/kit';
import { REAL_MAX, SIZES, duration, steps, type Algo } from './big-o-race.logic.ts';

const ALGOS: { id: Algo; label: string }[] = [
  { id: 'map', label: 'Tra hash map, O(1) trung bình' },
  { id: 'binary', label: 'Binary search, O(log n)' },
  { id: 'scan', label: 'Duyệt cả slice, O(n)' },
  { id: 'sort', label: 'Merge sort, O(n log n)' },
  { id: 'nested', label: 'Hai vòng lặp lồng, O(n²)' },
];
const fmt = (n: number) => n.toLocaleString('vi-VN');

export function BigORace() {
  const [at, setAt] = useState(1);
  const [prev, setPrev] = useState(1);
  const n = SIZES[at];
  const rows = useMemo(() => ALGOS.map((a) => ({ ...a, ...steps(a.id, n) })), [n]);
  const top = Math.log10(Math.max(...rows.map((r) => r.steps)) + 1);
  const times = (algo: Algo) => (steps(algo, n).steps / steps(algo, SIZES[prev]).steps).toLocaleString('vi-VN', { maximumFractionDigits: 1 });

  const text =
    prev === at
      ? 'Kéo n lên và xem số bước của cách nào tăng nhanh nhất.'
      : `n đổi từ ${fmt(SIZES[prev])} sang ${fmt(n)}: hash map ×${times('map')}, binary search ×${times('binary')}, duyệt ×${times('scan')}, hai vòng lặp ×${times('nested')}. Cách tăng theo n² mới là thứ làm app treo.`;

  return (
    <Panel>
      <Slider
        label="n: số phần tử"
        min={0}
        max={SIZES.length - 1}
        value={at}
        onChange={(v) => {
          if (v === at) return;
          setPrev(at);
          setAt(v);
        }}
        format={() => fmt(n)}
      />
      <Txt v="small" tone="muted">
        {n <= REAL_MAX ? `Số bước đếm từ một lần chạy thật với ${fmt(n)} phần tử.` : `n trên ${fmt(REAL_MAX)}: không chạy thật, số bước tính bằng công thức.`}
      </Txt>
      {rows.map((r) => (
        <View key={r.id} style={{ gap: 4 }}>
          <Txt v="small" strong>{r.label}</Txt>
          <Txt v="small">{`${fmt(r.steps)} bước (${r.measured ? 'đếm thật' : 'công thức'}), khoảng ${duration(r.steps)}`}</Txt>
          <Row wrap={false}>
            <Meter label={r.label} tone="ink" value={Math.log10(r.steps + 1) / top} />
          </Row>
        </View>
      ))}
      <Caption>{text}</Caption>
      <Txt v="small" tone="muted">
        Thanh dùng thang log: dài thêm một đoạn bằng nhau nghĩa là gấp 10. Thời gian là ước tính với 100 triệu bước đơn giản mỗi giây. Trường hợp xấu nhất: giá trị cần tìm không có, không cặp nào trùng. Binary search cần dữ liệu đã sắp xếp. Hash map ở đây là bản tự viết nhỏ để đếm được bước; công thức coi nó là 2 bước.
      </Txt>
    </Panel>
  );
}
