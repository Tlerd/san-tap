/** All times in ms. rtt: one round trip. download and exec: the JavaScript bundle. query: the server reading data. */
export type Params = { rtt: number; download: number; exec: number; query: number };
export type Mode = 'spa' | 'ssr' | 'ssg' | 'stream';
export type Seg = { label: string; from: number; to: number };
export type Line = { mode: Mode; name: string; segs: Seg[]; first: number; main: number; interactive: number };

export function timeline(p: Params): Line[] {
  const js = (from: number): Seg[] => [
    { label: 'tải JS', from, to: from + p.rtt + p.download },
    { label: 'chạy JS', from: from + p.rtt + p.download, to: from + p.rtt + p.download + p.exec },
  ];

  const shell: Seg = { label: 'HTML rỗng', from: 0, to: p.rtt };
  const spaJs = js(shell.to);
  const spaData: Seg = { label: 'gọi API', from: spaJs[1].to, to: spaJs[1].to + p.rtt + p.query };
  const spa: Line = { mode: 'spa', name: 'SPA', segs: [shell, ...spaJs, spaData], first: spaJs[1].to, main: spaData.to, interactive: spaData.to };

  const page: Seg = { label: 'server lấy data rồi gửi HTML', from: 0, to: p.rtt + p.query };
  const ssrJs = js(page.to);
  const ssr: Line = { mode: 'ssr', name: 'SSR', segs: [page, ...ssrJs], first: page.to, main: page.to, interactive: ssrJs[1].to };

  const file: Seg = { label: 'HTML dựng sẵn', from: 0, to: p.rtt };
  const ssgJs = js(file.to);
  const ssg: Line = { mode: 'ssg', name: 'SSG', segs: [file, ...ssgJs], first: file.to, main: file.to, interactive: ssgJs[1].to };

  const early: Seg = { label: 'khung HTML', from: 0, to: p.rtt };
  const rest: Seg = { label: 'phần data chảy tiếp', from: p.rtt, to: p.rtt + p.query };
  const streamJs = js(p.rtt);
  const stream: Line = { mode: 'stream', name: 'Streaming SSR', segs: [early, rest, ...streamJs], first: early.to, main: rest.to, interactive: Math.max(rest.to, streamJs[1].to) };

  return [spa, ssr, ssg, stream];
}
