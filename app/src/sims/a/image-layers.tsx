import React, { useState } from 'react';
import { View } from 'react-native';
import { Btn, Caption, Panel, Segmented, Toggle, Txt } from '../../ui';
import { useTheme } from '../../theme';
import { Bar, Transport, useRun } from './kit';
import { build, type Change } from './image-layers.logic';

export default function ImageLayers() {
  const { c } = useTheme();
  const [change, setChange] = useState<Change>('code');
  const [swapped, setSwapped] = useState(false);
  const [multi, setMulti] = useState(false);
  const r = build({ change, swapped, multi });
  const run = useRun(r.layers.length + 1, `${change}${swapped}${multi}`, 700);
  const shown = r.layers.slice(0, run.i);
  const last = shown[shown.length - 1];
  const full = build({ change: 'base', swapped, multi }).seconds;
  const elapsed = shown.reduce((a, l) => a + (l.cached ? 0 : l.sec), 0);

  return (
    <View style={{ gap: 12 }}>
      <Txt v="small">Bạn vừa đổi gì trước khi build lại?</Txt>
      <Segmented
        label="Thay đổi"
        value={change}
        onChange={setChange}
        options={[
          { value: 'nothing', label: 'Không đổi' },
          { value: 'code', label: 'Mã nguồn' },
          { value: 'deps', label: 'go.mod' },
          { value: 'base', label: 'Base image' },
        ]}
      />
      <Btn small label={swapped ? 'Đổi lại: go.mod lên trước' : 'Đảo hai dòng COPY'} onPress={() => setSwapped(!swapped)} />
      <Toggle label="Multi-stage" value={multi} onChange={setMulti} />
      <Transport run={run} />
      <Caption tone={last && !last.cached ? 'red' : 'mark'}>
        {!last
          ? 'Đoán layer nào phải build lại, rồi bấm Chạy.'
          : run.i === run.last
            ? `Build mất ${r.seconds} giây (ví dụ), không cache thì ${full} giây. ${swapped && change === 'code' ? 'COPY . . đứng trước nên đổi một dòng code cũng tải lại thư viện.' : 'Một layer đổi thì mọi layer sau nó trong cùng stage build lại.'}`
            : `${last.line}: ${last.cached ? 'lấy từ cache' : 'build lại'} vì ${last.why}.`}
      </Caption>
      <Panel style={{ gap: 6 }}>
        <Txt strong>Dockerfile (số ví dụ) · đã tốn {elapsed} giây</Txt>
        {r.layers.map((l, i) => {
          const seen = i < run.i;
          return (
            <View key={l.id} style={{ borderWidth: 1.5, borderStyle: seen && !l.cached ? 'solid' : 'dashed', borderColor: !seen ? c.line : l.cached ? c.court : c.red, backgroundColor: seen && !l.cached ? c.redSoft : 'transparent', borderRadius: 4, padding: 8 }}>
              {l.id === 'runbase' && (
                <Txt v="small" tone="muted">
                  Stage chạy (chỉ stage này nằm trong image cuối)
                </Txt>
              )}
              <Txt v="mono" style={{ fontSize: 12.5 }}>
                {l.line}
              </Txt>
              <Txt v="small" tone="muted">
                {l.mb} MB · {l.sec} giây{seen ? (l.cached ? ' · ✓ CACHE' : ' · ↻ BUILD LẠI') : ''}
              </Txt>
            </View>
          );
        })}
      </Panel>
      <Panel>
        <Txt strong>Image cuối: {r.finalMB} MB</Txt>
        <Bar label="Một stage (cả Go toolchain)" value={`${build({ change, swapped, multi: false }).finalMB} MB`} fraction={1} color={multi ? c.line : c.ink} />
        <Bar label="Multi-stage (chỉ binary)" value={`${build({ change, swapped, multi: true }).finalMB} MB`} fraction={build({ change, swapped, multi: true }).finalMB / build({ change, swapped, multi: false }).finalMB} color={multi ? c.court : c.line} />
      </Panel>
    </View>
  );
}
