import React, { useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '../../theme';
import { Btn, Caption, Chip, Panel, Row, Segmented, Txt } from '../../ui';
import { Slider, Stat, Stats } from '../b/kit';
import { block, contains, ip, overlaps, text } from './cidr-subnet.logic.ts';

const VPC = block(ip(10, 0, 0, 0), 16);
type Sub = { name: string; isPublic: boolean; third: number; prefix: number };
const START: Sub[] = [
  { name: 'public-a', isPublic: true, third: 0, prefix: 20 },
  { name: 'private-a', isPublic: false, third: 16, prefix: 20 },
  { name: 'private-b', isPublic: false, third: 32, prefix: 24 },
];

export function CidrSubnet() {
  const { c } = useTheme();
  const [prefix, setPrefix] = useState(24);
  const [third, setThird] = useState(5);
  const [fourth, setFourth] = useState(77);
  const [subs, setSubs] = useState(START);
  const addr = ip(10, 0, third, fourth);
  const one = block(addr, prefix);
  const blocks = subs.map((s) => ({ ...s, b: block(ip(10, 0, s.third, 0), s.prefix) }));
  const clashes = blocks.flatMap((a, i) => blocks.slice(i + 1).filter((b) => overlaps(a.b, b.b)).map((b) => `${a.name} và ${b.name}`));
  const home = blocks.filter((s) => contains(s.b, addr));
  const edit = (i: number, patch: Partial<Sub>) => setSubs(subs.map((s, j) => (j === i ? { ...s, ...patch } : s)));

  return (
    <Panel>
      <Txt strong>Một khối CIDR</Txt>
      <Slider label="Địa chỉ: số thứ ba" min={0} max={255} value={third} onChange={setThird} format={(v) => `10.0.${v}.x`} />
      <Slider label="Địa chỉ: số thứ tư" min={0} max={255} value={fourth} onChange={setFourth} format={(v) => `10.0.${third}.${v}`} />
      <Slider label="Độ dài prefix" min={16} max={28} value={prefix} onChange={setPrefix} format={(v) => `/${v}`} />
      <Stats>
        <Stat label="Khối" value={`${text(one.first)}/${prefix}`} />
        <Stat label="Địa chỉ mạng (đầu)" value={text(one.first)} />
        <Stat label="Broadcast (cuối)" value={text(one.last)} />
        <Stat label="Tổng địa chỉ" value={one.size.toLocaleString('vi-VN')} />
        <Stat label="Máy dùng được, mạng thường" value={one.classic.toLocaleString('vi-VN')} />
        <Stat label="Máy dùng được, AWS hoặc Azure" value={one.cloud.toLocaleString('vi-VN')} />
      </Stats>
      <Caption>{`/${prefix} giữ cố định ${prefix} bit đầu, còn ${32 - prefix} bit cho máy: 2^${32 - prefix} = ${one.size.toLocaleString('vi-VN')} địa chỉ. Tăng prefix thêm 1 thì khối còn một nửa. AWS và Azure giữ lại 5 địa chỉ mỗi subnet; GCP giữ 4.`}</Caption>

      <Txt strong>{`Chia VPC ${text(VPC.first)}/16`}</Txt>
      <Txt v="small" tone="muted">Thử kéo private-b vào trong private-a để thấy cảnh báo chồng lấn.</Txt>
      {blocks.map((s, i) => (
        <View key={s.name} style={{ gap: 4 }}>
          <Row>
            <Txt v="small" strong>{s.name}</Txt>
            <Chip label={s.isPublic ? 'public: có đường ra internet gateway' : 'private: không nhận kết nối từ internet'} tone={s.isPublic ? 'mark' : 'ink'} />
          </Row>
          <Txt v="small" tone="muted">{`${text(s.b.first)}/${s.prefix}: từ ${text(s.b.first)} tới ${text(s.b.last)}, dùng được ${s.b.cloud}`}</Txt>
          <Slider label={`${s.name}: bắt đầu quanh`} min={0} max={255} value={s.third} onChange={(v) => edit(i, { third: v })} format={(v) => `10.0.${v}.0`} />
          <Segmented label={`${s.name}: prefix`} value={String(s.prefix)} onChange={(v) => edit(i, { prefix: Number(v) })} options={['18', '20', '24', '28'].map((v) => ({ value: v, label: `/${v}` }))} />
          <View style={{ height: 10, backgroundColor: c.sunken, borderRadius: 5 }}>
            <View style={{ position: 'absolute', height: 10, left: `${((s.b.first - VPC.first) / VPC.size) * 100}%`, width: `${Math.max(0.8, (s.b.size / VPC.size) * 100)}%`, backgroundColor: s.isPublic ? c.mark : c.ink, borderRadius: 3 }} />
          </View>
        </View>
      ))}
      <Caption tone={clashes.length ? 'red' : 'court'}>
        {(clashes.length ? `Cảnh báo chồng lấn: ${clashes.join(', ')}. Cloud sẽ từ chối tạo subnet. ` : 'Không subnet nào chồng lên nhau. ') +
          `Địa chỉ ${text(addr)} ${home.length ? `thuộc ${home.map((s) => s.name).join(' và ')}` : 'không thuộc subnet nào'}.`}
      </Caption>
      <Txt v="small" tone="muted">Khối luôn bắt đầu ở bội số cỡ của nó, nên điểm bắt đầu tự lùi về mốc. Public hay private do bảng định tuyến quyết định, không do địa chỉ.</Txt>
      <Btn small kind="quiet" label="Làm lại" onPress={() => { setSubs(START); setPrefix(24); setThird(5); setFourth(77); }} />
    </Panel>
  );
}
