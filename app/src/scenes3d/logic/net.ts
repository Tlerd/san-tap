/** Số ví dụ, cỡ độ lớn khi gọi từ Việt Nam. */
export type Place = 'vn' | 'sg' | 'us';
export const PLACES: Record<Place, { name: string; rtt: number }> = {
  vn: { name: 'Việt Nam', rtt: 10 },
  sg: { name: 'Singapore', rtt: 40 },
  us: { name: 'Mỹ', rtt: 200 },
};
export const DNS_MS = 20;
export const WORK_MS = 15;
export type Phase = { id: 'dns' | 'tcp' | 'tls' | 'http' | 'work'; name: string; ms: number; trips: number };

/** TLS 1.3 tốn 1 vòng. Kết nối giữ sẵn thì bỏ qua DNS, TCP và TLS. */
export function phases(place: Place, reuse: boolean): Phase[] {
  const rtt = PLACES[place].rtt;
  const open: Phase[] = [
    { id: 'dns', name: 'DNS', ms: DNS_MS, trips: 0 },
    { id: 'tcp', name: 'TCP', ms: rtt, trips: 1 },
    { id: 'tls', name: 'TLS', ms: rtt, trips: 1 },
  ];
  const ask: Phase[] = [
    { id: 'http', name: 'HTTP', ms: rtt, trips: 1 },
    { id: 'work', name: 'Xử lý', ms: WORK_MS, trips: 0 },
  ];
  return reuse ? ask : [...open, ...ask];
}
export const totalMs = (p: Phase[]): number => p.reduce((a, x) => a + x.ms, 0);
export const trips = (p: Phase[]): number => p.reduce((a, x) => a + x.trips, 0);
/** Tổng thời gian của n request nối tiếp nhau. */
export function sequenceMs(place: Place, keepAlive: boolean, n: number): number {
  let t = 0;
  for (let i = 0; i < n; i++) t += totalMs(phases(place, keepAlive && i > 0));
  return t;
}
