import React, { useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '../../theme';
import { Btn, Caption, Panel, Txt } from '../../ui';
import { Slider } from '../b/kit';
import { timeline, type Line, type Params } from './ssr-timeline.logic.ts';

const START: Params = { rtt: 150, download: 500, exec: 300, query: 400 };
const s = (ms: number) => `${(ms / 1000).toFixed(2)}s`;

const MARKS = [
  { key: 'first', sign: '◆', label: 'có nội dung đầu tiên' },
  { key: 'main', sign: '★', label: 'thấy nội dung chính' },
  { key: 'interactive', sign: '●', label: 'bấm được' },
] as const;

/** Marks that are too close to tell apart are written side by side. */
function clusters(l: Line, end: number) {
  const out: { at: number; signs: string }[] = [];
  for (const m of MARKS) {
    const near = out.find((g) => Math.abs(g.at - l[m.key]) < end * 0.04);
    if (near) near.signs += m.sign;
    else out.push({ at: l[m.key], signs: m.sign });
  }
  return out;
}

export function SsrTimeline() {
  const { c } = useTheme();
  const [p, setP] = useState(START);
  const [changed, setChanged] = useState<keyof Params | null>(null);
  const lines = timeline(p);
  const end = Math.max(...lines.map((l) => l.interactive));
  const pct = (t: number) => `${(t / end) * 100}%` as const;
  const set = (k: keyof Params) => (v: number) => {
    setP((x) => ({ ...x, [k]: v }));
    setChanged(k);
  };
  const [spa, ssr, , stream] = lines;
  const why: Record<keyof Params, string> = {
    rtt: `Mỗi vòng đi về tốn ${p.rtt} ms. SPA đi ba vòng nối đuôi (HTML, JS, API) nên mạng chậm làm nó thiệt nhất.`,
    download: `JS lớn hay mạng yếu: SPA trắng tới ${s(spa.first)}. SSR đã cho đọc từ ${s(ssr.main)} nhưng bấm chưa ăn tới ${s(ssr.interactive)}.`,
    exec: `Máy yếu chạy JS lâu. HTML hiện sẵn vẫn phải chờ hydrate xong ở ${s(ssr.interactive)} mới bấm được.`,
    query: `Query mất ${p.query} ms. SSR không gửi gì cho tới khi có data (${s(ssr.first)}), streaming gửi khung ngay ở ${s(stream.first)}.`,
  };

  return (
    <Panel>
      <Slider label="Mạng: một vòng đi về (RTT)" min={20} max={600} step={10} value={p.rtt} onChange={set('rtt')} format={(v) => `${v} ms`} />
      <Slider label="Thời gian tải gói JS" min={50} max={3000} step={50} value={p.download} onChange={set('download')} format={(v) => `${v} ms`} />
      <Slider label="Thời gian chạy JS và hydrate" min={20} max={2000} step={20} value={p.exec} onChange={set('exec')} format={(v) => `${v} ms`} />
      <Slider label="Server lấy data" min={20} max={3000} step={20} value={p.query} onChange={set('query')} format={(v) => `${v} ms`} />
      {lines.map((l) => (
        <View key={l.mode} style={{ gap: 3 }} accessible accessibilityLabel={`${l.name}: nội dung đầu ${s(l.first)}, nội dung chính ${s(l.main)}, bấm được ${s(l.interactive)}`}>
          <Txt v="small" strong>{l.name}</Txt>
          <View style={{ marginHorizontal: 8 }}>
            {l.segs.map((g, i) => (
              <View key={i} style={{ height: 16, flexDirection: 'row' }}>
                <View style={{ position: 'absolute', left: pct(g.from), width: pct(g.to - g.from), top: 3, height: 10, borderRadius: 2, backgroundColor: g.label.endsWith('JS') ? c.inkSoft : c.courtSoft, borderWidth: 1, borderColor: g.label.endsWith('JS') ? c.ink : c.court }} />
                <Txt v="small" tone="muted" lines={1} style={{ position: 'absolute', fontSize: 11, lineHeight: 16, ...(g.from < end / 2 ? { left: pct(g.to), paddingLeft: 4 } : { right: pct(end - g.from), paddingRight: 4 }) }}>
                  {g.label}
                </Txt>
              </View>
            ))}
            <View style={{ height: 18 }}>
              {clusters(l, end).map((g) => (
                <Txt key={g.at} style={{ position: 'absolute', top: 0, fontSize: 13, lineHeight: 18, ...(g.at < end * 0.85 ? { left: pct(g.at), marginLeft: -6 } : { right: pct(end - g.at), marginRight: -6 }) }}>
                  {g.signs}
                </Txt>
              ))}
            </View>
          </View>
          <Txt v="small">{MARKS.map((m) => `${m.sign} ${s(l[m.key])}`).join('   ')}</Txt>
        </View>
      ))}
      <Txt v="small" tone="muted">{`Cùng một trục thời gian, từ 0 tới ${s(end)}. ${MARKS.map((m) => `${m.sign} ${m.label}`).join(', ')}.`}</Txt>
      <Caption>{changed ? why[changed] : `Cùng mạng và cùng JS: SPA cho thấy nội dung chính ở ${s(spa.main)}, SSR ở ${s(ssr.main)}. Kéo một thanh để xem ai thiệt.`}</Caption>
      <Btn small kind="quiet" label="Làm lại" onPress={() => { setP(START); setChanged(null); }} style={{ alignSelf: 'flex-start' }} />
      <Txt v="small" tone="muted">
        Đơn giản hóa: bỏ qua DNS, TLS và CSS; một gói JS tải sau HTML; API gọi sau khi JS chạy; hydrate nằm trong "chạy JS". SSG nhanh vì HTML dựng lúc build, đổi lại data có thể cũ. SPA coi như bấm được khi data về.
      </Txt>
    </Panel>
  );
}
