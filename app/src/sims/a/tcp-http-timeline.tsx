import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import Svg, { Line, Polygon, Text as SvgText } from 'react-native-svg';
import { Caption, Panel, Toggle, Txt } from '../../ui';
import { useTheme } from '../../theme';
import { Transport, useRun, useSvgText, Range } from './kit';
import { timeline, type Msg } from './tcp-http-timeline.logic';

const W = 320;
const CLIENT = 46;
const SERVER = 314;
const ROW = 34;

export default function TcpHttpTimeline() {
  const { c } = useTheme();
  const text = useSvgText();
  const [rtt, setRtt] = useState(60);
  const [server, setServer] = useState(30);
  const [keepAlive, setKeepAlive] = useState(true);
  const [http2, setHttp2] = useState(false);
  const [six, setSix] = useState(true);
  const input = { rtt, server, keepAlive, http2, requests: six ? 6 : 1 };
  const r = useMemo(() => timeline(input), [rtt, server, keepAlive, http2, six]);
  const run = useRun(r.msgs.length + 1, JSON.stringify(input), 450);
  const shown = r.msgs.slice(0, run.i);
  const last: Msg | undefined = shown[shown.length - 1];
  const height = r.msgs.length * ROW + 30;
  const color = { DNS: c.muted, TCP: c.ink, 'TLS 1.3': c.markText, HTTP: c.court };

  const caption = !last
    ? 'Bấm Chạy hoặc Bước để gửi từng thông điệp.'
    : run.i === r.msgs.length
      ? `Tổng ${r.total} ms: ${r.roundTrips} lượt đi-về × ${rtt} ms, cộng thời gian server. Mở ${r.connections} kết nối TCP.`
      : last.phase === 'HTTP'
        ? `${last.dir === 'out' ? 'Request' : 'Response'}: ${last.label}. Chỉ phần này mang dữ liệu bạn cần.`
        : `${last.phase}: ${last.label}. Đây là chi phí dựng đường trước khi gửi được request.`;

  return (
    <View style={{ gap: 12 }}>
      <Panel>
        <Range label="RTT (đi và về)" value={rtt} min={10} max={300} step={10} onChange={setRtt} format={(v) => `${v} ms`} />
        <Range label="Server xử lý một request" value={server} min={0} max={200} step={10} onChange={setServer} format={(v) => `${v} ms`} />
        <Toggle label="Gửi 6 request (tắt: 1 request)" value={six} onChange={setSix} />
        <Toggle label={http2 ? 'Keep-alive (HTTP/2 luôn giữ kết nối)' : 'Keep-alive: dùng lại kết nối'} value={keepAlive || http2} onChange={setKeepAlive} />
        <Toggle label="HTTP/2 multiplexing" value={http2} onChange={setHttp2} />
      </Panel>
      <Txt strong>
        Tổng: {r.total} ms · {r.roundTrips} lượt đi-về
      </Txt>
      <Transport run={run} />
      <Caption>{caption}</Caption>
      <Panel style={{ padding: 8 }}>
        <Svg width="100%" viewBox={`0 0 ${W} ${height}`} style={{ aspectRatio: W / height }} accessibilityLabel={`Biểu đồ trình tự, tổng ${r.total} mili giây`}>
          <SvgText x={CLIENT} y={12} textAnchor="middle" {...text}>Client</SvgText>
          <SvgText x={SERVER} y={12} textAnchor="end" {...text}>Server (DNS)</SvgText>
          <Line x1={CLIENT} y1={18} x2={CLIENT} y2={height} stroke={c.line} />
          <Line x1={SERVER} y1={18} x2={SERVER} y2={height} stroke={c.line} />
          {shown.map((m, i) => {
            const y = 34 + i * ROW;
            const [x1, x2] = m.dir === 'out' ? [CLIENT, SERVER] : [SERVER, CLIENT];
            const tip = m.dir === 'out' ? -8 : 8;
            const col = color[m.phase];
            return (
              <React.Fragment key={i}>
                <SvgText x={0} y={y} {...text} fontSize={10} fill={c.muted}>{`${m.at}ms`}</SvgText>
                <Line x1={x1} y1={y} x2={x2} y2={y + 14} stroke={col} strokeWidth={m.phase === 'HTTP' ? 2.5 : 1.5} strokeDasharray={m.phase === 'DNS' ? '4 3' : undefined} />
                <Polygon points={`${x2},${y + 14} ${x2 + tip},${y + 9} ${x2 + tip},${y + 17}`} fill={col} />
                <SvgText x={(CLIENT + SERVER) / 2} y={y} textAnchor="middle" {...text} fontSize={10}>
                  {`${m.phase} · ${m.label}`}
                </SvgText>
              </React.Fragment>
            );
          })}
        </Svg>
      </Panel>
      <Txt v="small" tone="muted">
        Số ví dụ. Giả sử DNS chưa có trong cache (1 RTT), không mất gói, không dùng lại phiên TLS. Trục dọc không theo tỉ lệ. Trình duyệt thật thường mở tới 6 kết nối HTTP/1.1 song song cho một host.
      </Txt>
    </View>
  );
}
