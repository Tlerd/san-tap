/** Đường tín hiệu trong cảnh region: request, cáp giữa zone, điện. */
import { instancesPerZone, serving } from './cloud.ts';

export type ZoneTraffic = 'ok' | 'lost' | 'off';
/** Cặp zone của từng đường cáp, đúng thứ tự `flow:link:<n>` trong mô hình. */
export const LINKS: [number, number][] = [[0, 1], [1, 2], [0, 2]];

export function zoneSignals(spread: 1 | 3, down: number | null): { traffic: ZoneTraffic[]; power: boolean[]; links: boolean[] } {
  const up = serving(spread, down).up;
  return {
    // Cửa vào chỉ gửi request tới zone còn sống. Không còn bản nào thì request tới đâu cũng lỗi.
    traffic: instancesPerZone(spread).map((n, z) => (!n ? 'off' : z !== down ? 'ok' : up ? 'off' : 'lost')),
    power: [0, 1, 2].map((z) => z !== down),
    links: LINKS.map(([a, b]) => a !== down && b !== down),
  };
}
