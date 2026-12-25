import React, { useState } from 'react';
import { Caption, Panel, Segmented, Txt } from '../../ui';
import { Bar } from '../a/kit';
import { Slider, Stat, Stats } from '../b/kit';
import { BIG_FOLLOWED, FOLLOWS, WRITE_RATE, cost, type Strategy } from './fanout-feed.logic.ts';

const NAMES: Record<Strategy, string> = { write: 'Ghi sẵn (on write)', read: 'Gom khi đọc (on read)', hybrid: 'Lai' };
const fmt = (n: number) => Math.round(n).toLocaleString('vi-VN');
const round = (n: number) => Number(n.toPrecision(2));

export function FanoutFeed() {
  const [strategy, setStrategy] = useState<Strategy>('write');
  const [exp, setExp] = useState(3);
  const [posts, setPosts] = useState(5);
  const [opens, setOpens] = useState(10);
  const [texp, setTexp] = useState(4);
  const x = { followers: round(10 ** exp), posts, opens, threshold: round(10 ** texp) };
  const now = cost(strategy, x);
  const all = (['write', 'read', 'hybrid'] as const).map((s) => ({ s, ...cost(s, x) }));
  const max = Math.max(...all.map((a) => a.writes + a.extraReads));
  const delay = now.delaySeconds < 1 ? 'dưới 1 giây' : now.delaySeconds < 120 ? `${fmt(now.delaySeconds)} giây` : `${fmt(now.delaySeconds / 60)} phút`;

  const text = now.push
    ? `${strategy === 'hybrid' ? 'Dưới ngưỡng nên ghi sẵn. ' : ''}Mỗi bài được chép vào ${fmt(x.followers)} feed. Đọc rẻ, nhưng người cuối cùng thấy bài sau ${delay}.`
    : `${strategy === 'hybrid' ? 'Tài khoản lớn hơn ngưỡng nên không ghi sẵn. ' : ''}Bài chỉ ghi một lần, hiện gần như ngay. Cái giá: ${fmt(x.followers)} người theo dõi phải hỏi tài khoản này mỗi lần mở feed.`;

  return (
    <Panel>
      <Segmented label="Cách phát bài" value={strategy} onChange={setStrategy} options={(Object.keys(NAMES) as Strategy[]).map((s) => ({ value: s, label: NAMES[s] }))} />
      <Slider label="Người theo dõi của tài khoản" min={1} max={7} step={0.25} value={exp} onChange={setExp} format={() => fmt(x.followers)} />
      <Slider label="Số bài mỗi ngày" min={1} max={50} value={posts} onChange={setPosts} />
      <Slider label="Mỗi người mở feed mỗi ngày" min={1} max={50} value={opens} onChange={setOpens} format={(v) => `${v} lần`} />
      {strategy === 'hybrid' ? <Slider label="Ngưỡng coi là tài khoản lớn" min={2} max={7} step={0.25} value={texp} onChange={setTexp} format={() => `${fmt(x.threshold)} người`} /> : null}
      <Stats>
        <Stat label="Lần ghi mỗi ngày" value={fmt(now.writes)} />
        <Stat label="Lần đọc thêm mỗi ngày" value={fmt(now.extraReads)} />
        <Stat label="Nguồn phải đọc khi mở feed" value={String(now.readsPerOpen)} />
        <Stat label="Người cuối thấy bài sau" value={delay} />
      </Stats>
      <Txt v="small" strong>Tổng thao tác mỗi ngày do tài khoản này gây ra</Txt>
      {all.map((a) => (
        <Bar key={a.s} label={`${NAMES[a.s]}${a.s === strategy ? ' (đang chọn)' : ''}`} value={`ghi ${fmt(a.writes)}, đọc ${fmt(a.extraReads)}`} fraction={(a.writes + a.extraReads) / max} strong={a.s === strategy} />
      ))}
      <Caption>{text}</Caption>
      <Txt v="small" tone="muted">{`Giả định ví dụ: ghi được ${fmt(WRITE_RATE)} feed mỗi giây; mỗi người theo dõi ${FOLLOWS} tài khoản, trong đó ${BIG_FOLLOWED} tài khoản lớn ở cách lai. Bỏ qua cache, xếp hạng và người không hoạt động. Một lần ghi và một lần đọc không tốn như nhau.`}</Txt>
    </Panel>
  );
}
