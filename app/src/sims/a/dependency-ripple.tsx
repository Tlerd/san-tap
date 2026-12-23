import React, { useState } from 'react';
import { View } from 'react-native';
import Svg, { Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { Btn, Caption, Panel, Row, Segmented, Toggle, Txt } from '../../ui';
import { useTheme } from '../../theme';
import { useSvgText } from './kit';
import { FILES, canSwap, edges, files, ripple, type Change, type FileId } from './dependency-ripple.logic';

const POS: Record<FileId, [number, number]> = {
  main: [112, 6],
  handlerTest: [4, 46],
  handler: [112, 66],
  serviceTest: [4, 126],
  service: [112, 126],
  pricingTest: [218, 66],
  pricing: [218, 126],
  ports: [112, 186],
  fakeRepo: [4, 236],
  repo: [112, 236],
  notifier: [218, 196],
};
const BW = 100;
const BH = 26;

export default function DependencyRipple() {
  const { c } = useTheme();
  const text = useSvgText();
  const [iface, setIface] = useState(false);
  const [change, setChange] = useState<Change>('swap');
  const [file, setFile] = useState<FileId | null>(null);
  const list = files(iface);
  const picked = file && list.includes(file) ? file : null;
  const kind: Change = change === 'swap' && picked && !canSwap(picked) ? 'contract' : change;
  const hits = picked ? ripple(picked, kind, iface) : [];
  const hit = new Set(hits.map((h) => h.file));

  return (
    <View style={{ gap: 12 }}>
      <Toggle label="Đặt interface giữa service và repo" value={iface} onChange={setIface} />
      <Segmented
        label="Kiểu thay đổi"
        value={change}
        onChange={setChange}
        options={[
          { value: 'internal', label: 'Sửa bên trong' },
          { value: 'contract', label: 'Đổi chữ ký hàm' },
          { value: 'swap', label: 'Thay bản cài đặt' },
        ]}
      />
      <Txt v="small">Chọn file để đổi:</Txt>
      <Row gap={6}>
        {list.map((f) => (
          <Btn key={f} small kind={picked === f ? 'primary' : 'outline'} label={FILES[f]} onPress={() => setFile(f)} />
        ))}
      </Row>
      <Caption tone={hits.length > 2 ? 'red' : hits.length ? 'court' : 'mark'}>
        {!picked
          ? 'Thử chọn repo.go với "Thay bản cài đặt", rồi bật interface và so số file.'
          : change !== kind
            ? `Chỉ repo.go và notifier.go có "bản cài đặt khác", nên ở đây tính là đổi chữ ký: phải sửa ${hits.length} file.`
            : `Phải sửa ${hits.length} file. ${kind === 'internal' ? 'Bên gọi không thấy gì đổi.' : kind === 'contract' ? 'Đổi hợp đồng thì bên gọi phải sửa, interface không che được.' : iface && picked === 'repo' ? 'Service chỉ biết interface nên đứng yên; chỉ main.go đổi chỗ lắp ráp.' : 'Ai nêu tên kiểu cụ thể thì phải sửa theo.'}`}
      </Caption>
      <Panel style={{ padding: 8 }}>
        <Svg width="100%" viewBox="0 0 320 268" style={{ aspectRatio: 320 / 268 }} accessibilityLabel="Đồ thị phụ thuộc giữa các file">
          {edges(iface).map((e, i) => {
            const [ax, ay] = POS[e.from];
            const [bx, by] = POS[e.to];
            const down = by > ay;
            const same = by === ay;
            const x1 = same ? (bx > ax ? ax + BW : ax) : ax + BW / 2;
            const y1 = same ? ay + BH / 2 : down ? ay + BH : ay;
            const x2 = same ? (bx > ax ? bx : bx + BW) : bx + BW / 2;
            const y2 = same ? by + BH / 2 : down ? by : by + BH;
            const a = Math.atan2(y2 - y1, x2 - x1);
            const head = [0.45, -0.45].map((d) => `${x2 - 7 * Math.cos(a + d)},${y2 - 7 * Math.sin(a + d)}`).join(' ');
            const hot = hit.has(e.from) && hit.has(e.to);
            return (
              <React.Fragment key={i}>
                <Line x1={x1} y1={y1} x2={x2} y2={y2} stroke={hot ? c.red : c.line} strokeWidth={hot ? 2 : 1} strokeDasharray={e.kind === 'implements' ? '4 3' : undefined} />
                <Polygon points={`${x2},${y2} ${head}`} fill={hot ? c.red : c.muted} />
              </React.Fragment>
            );
          })}
          {list.map((f) => {
            const [x, y] = POS[f];
            const on = hit.has(f);
            return (
              <React.Fragment key={f}>
                <Rect x={x} y={y} width={BW} height={BH} rx={4} fill={on ? c.redSoft : f === 'ports' ? c.inkSoft : c.sheet} stroke={on ? c.red : c.line} strokeWidth={on ? 2.5 : 1} />
                <SvgText x={x + BW / 2} y={y + 17} textAnchor="middle" {...text} fontSize={10.5}>
                  {(on ? '✎ ' : '') + FILES[f]}
                </SvgText>
              </React.Fragment>
            );
          })}
        </Svg>
        <Txt v="small" tone="muted">
          Mũi tên: file này dùng file kia. Nét đứt: cài đặt interface.
        </Txt>
      </Panel>
      {picked && (
        <Panel>
          <Txt strong>Số file phải đụng: {hits.length}</Txt>
          {hits.map((h) => (
            <Txt key={h.file} v="small">
              ✎ {FILES[h.file]}: {h.why}
            </Txt>
          ))}
          <Txt v="small" tone="muted">
            {iface ? 'Không có interface' : 'Có interface'} thì cùng thay đổi này đụng {ripple(iface && (picked === 'ports' || picked === 'fakeRepo') ? 'repo' : picked, kind, !iface).length} file.
          </Txt>
          <Btn small kind="quiet" label="Đặt lại" onPress={() => setFile(null)} />
        </Panel>
      )}
    </View>
  );
}
