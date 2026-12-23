// Đổi một file thì file nào phải sửa theo, có và không có interface giữa service và repo.
export type FileId = 'main' | 'handler' | 'handlerTest' | 'service' | 'serviceTest' | 'pricing' | 'pricingTest' | 'repo' | 'notifier' | 'ports' | 'fakeRepo';
export type Change = 'internal' | 'contract' | 'swap';
/** calls: gọi hàm của file kia; names: nêu tên kiểu cụ thể (tạo ra hoặc khai báo); implements: cài đặt interface. */
export type Edge = { from: FileId; to: FileId; kind: 'calls' | 'names' | 'implements' };

export const FILES: Record<FileId, string> = {
  main: 'main.go',
  handler: 'handler.go',
  handlerTest: 'handler_test.go',
  service: 'service.go',
  serviceTest: 'service_test.go',
  pricing: 'pricing.go',
  pricingTest: 'pricing_test.go',
  repo: 'repo.go',
  notifier: 'notifier.go',
  ports: 'ports.go',
  fakeRepo: 'fake_repo_test.go',
};

export function edges(iface: boolean): Edge[] {
  const e = (from: FileId, to: FileId, kind: Edge['kind'] = 'calls'): Edge => ({ from, to, kind });
  const common = [
    e('main', 'handler', 'names'),
    e('main', 'service', 'names'),
    e('main', 'repo', 'names'),
    e('main', 'notifier', 'names'),
    e('handler', 'service'),
    e('handlerTest', 'handler'),
    e('handlerTest', 'service'),
    e('service', 'pricing'),
    e('service', 'notifier'),
    e('service', 'notifier', 'names'),
    e('serviceTest', 'service'),
    e('pricingTest', 'pricing'),
  ];
  return iface
    ? [...common, e('service', 'ports'), e('repo', 'ports', 'implements'), e('fakeRepo', 'ports', 'implements'), e('serviceTest', 'fakeRepo', 'names')]
    : [...common, e('service', 'repo'), e('service', 'repo', 'names'), e('serviceTest', 'repo'), e('serviceTest', 'repo', 'names')];
}

export const files = (iface: boolean): FileId[] => (Object.keys(FILES) as FileId[]).filter((f) => iface || (f !== 'ports' && f !== 'fakeRepo'));

export const canSwap = (f: FileId) => f === 'repo' || f === 'notifier';

export type Hit = { file: FileId; why: string };

export function ripple(file: FileId, change: Change, iface: boolean): Hit[] {
  const all = edges(iface);
  const hits = new Map<FileId, string>();
  const add = (f: FileId, why: string) => {
    if (!hits.has(f)) hits.set(f, why);
  };
  add(file, change === 'swap' ? 'viết bản cài đặt mới' : 'file bạn đổi');
  if (change === 'contract') {
    // đổi chữ ký một hàm của repo sau interface nghĩa là đổi cả interface
    const contract: FileId = iface && (file === 'repo' || file === 'fakeRepo') ? 'ports' : file;
    add(contract, 'chữ ký nằm trong interface');
    for (const x of all) {
      if (x.to !== contract) continue;
      if (x.kind === 'calls') add(x.from, `gọi hàm của ${FILES[contract]}`);
      if (x.kind === 'implements') add(x.from, `phải cài đặt đúng ${FILES[contract]}`);
    }
  }
  if (change === 'swap')
    for (const x of all) if (x.to === file && x.kind === 'names') add(x.from, `nêu tên kiểu cụ thể trong ${FILES[file]}`);
  return [...hits].map(([f, why]) => ({ file: f, why }));
}
