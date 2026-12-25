import React, { useState } from 'react';
import { View } from 'react-native';
import { radius, useTheme } from '../../theme';
import { Btn, Caption, Panel, Row, Segmented, Txt } from '../../ui';
import { Node, Stat, Stats } from '../b/kit';
import { create, encrypt, readable, rotateData, rotateMaster, type State, type Theft } from './envelope-keys.logic.ts';

export function EnvelopeKeys() {
  const { c } = useTheme();
  const [s, setS] = useState<State>(create);
  const [theft, setTheft] = useState<Theft>('db');
  const [stolen, setStolen] = useState(1);
  const [last, setLast] = useState<'start' | 'enc' | 'master' | 'data' | 'theft'>('start');
  const leaked = readable(s, theft, stolen);
  const full = s.records.length >= 12;

  const steal = (t: Theft) => {
    setTheft(t);
    setStolen(s.keys[0].version);
    setLast('theft');
  };

  let text = 'Mỗi bản ghi được mã hóa bằng khóa dữ liệu. Khóa dữ liệu lại được master key "gói" (mã hóa) rồi mới lưu.';
  if (last === 'enc') text = 'Bản ghi mới dùng phiên bản hiện tại của khóa dữ liệu. Master key không chạm vào bản ghi.';
  if (last === 'master') text = `Xoay master key: chỉ gói lại ${s.work.rewrapped} khóa dữ liệu. Không bản ghi nào phải mã hóa lại, nên nhanh dù có hàng triệu dòng.`;
  if (last === 'data') text = `Xoay khóa dữ liệu: phải giải mã rồi mã hóa lại ${s.work.reencrypted} bản ghi của khóa đó. Tốn hơn, nhưng khóa cũ hết dùng được với dữ liệu mới.`;
  if (last === 'theft')
    text =
      theft === 'db'
        ? 'Chỉ mất database: kẻ trộm thấy bản mã và khóa đã gói, không đọc được nội dung. Vẫn lộ số dòng và cột không mã hóa.'
        : theft === 'db+dek'
          ? `Mất database và khóa K1 phiên bản ${stolen}: chỉ lộ bản ghi của Sân A. Bản ghi Sân B vẫn an toàn.`
          : 'Mất database và master key: mở được mọi khóa đã gói, nên lộ hết. Vì thế master key nằm trong KMS, không nằm cạnh dữ liệu.';
  if (last !== 'theft' && theft === 'db+dek' && stolen !== s.keys[0].version)
    text += ` Khóa K1 kẻ trộm giữ đã cũ: bản database lấy lúc này không đọc được. Bản đã chép trước đó thì vẫn lộ.`;

  return (
    <Panel>
      <Row style={{ alignItems: 'stretch' }}>
        <Node title={`Master key v${s.master}`} status="nằm trong KMS, không ra khỏi đó" tone="ink" />
        {s.keys.map((k) => (
          <Node key={k.id} title={`Khóa ${k.id} v${k.version} (${k.owner})`} status={`lưu dạng đã gói bằng master v${k.wrappedBy}`} tone="muted" />
        ))}
      </Row>
      <Txt v="small" strong>Bản ghi trong database</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {s.records.map((r) => {
          const open = leaked.includes(r);
          return (
            <View key={r.id} style={{ borderWidth: open ? 2 : 1, borderColor: open ? c.red : c.line, backgroundColor: open ? c.redSoft : c.sunken, borderRadius: radius.control, paddingHorizontal: 8, paddingVertical: 4, minWidth: 92 }}>
              <Txt v="small" strong>{`#${r.id}`}</Txt>
              <Txt v="small">{`${r.key} v${r.version}`}</Txt>
              <Txt v="small" tone={open ? 'red' : 'muted'}>{open ? 'đọc được' : 'bản mã'}</Txt>
            </View>
          );
        })}
      </View>
      <Row>
        <Btn small label="Ghi bản ghi Sân A" disabled={full} onPress={() => { setS(encrypt(s, 'K1')); setLast('enc'); }} />
        <Btn small label="Ghi bản ghi Sân B" disabled={full} onPress={() => { setS(encrypt(s, 'K2')); setLast('enc'); }} />
        <Btn small kind="primary" label="Xoay master key" onPress={() => { setS(rotateMaster(s)); setLast('master'); }} />
        <Btn small label="Xoay khóa K1" onPress={() => { setS(rotateData(s, 'K1')); setLast('data'); }} />
        <Btn small label="Xoay khóa K2" onPress={() => { setS(rotateData(s, 'K2')); setLast('data'); }} />
        <Btn small kind="quiet" label="Làm lại" onPress={() => { setS(create()); setTheft('db'); setStolen(1); setLast('start'); }} />
      </Row>
      <Txt v="small" strong>Kẻ trộm lấy được gì?</Txt>
      <Segmented label="Kẻ trộm lấy được gì" value={theft} onChange={steal} options={[{ value: 'db', label: 'Chỉ database' }, { value: 'db+dek', label: 'Database và khóa K1' }, { value: 'db+master', label: 'Database và master key' }]} />
      <Stats>
        <Stat label="Khóa vừa gói lại" value={String(s.work.rewrapped)} />
        <Stat label="Bản ghi vừa mã hóa lại" value={String(s.work.reencrypted)} />
        <Stat label="Bản ghi bị lộ" value={`${leaked.length} / ${s.records.length}`} tone={leaked.length ? 'red' : 'court'} />
      </Stats>
      <Caption>{text}</Caption>
    </Panel>
  );
}
