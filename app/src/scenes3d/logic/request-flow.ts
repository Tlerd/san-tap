import { PLACES, type Place } from './net.ts';

export type JourneyChannel = 'wifi' | 'dns' | 'subsea' | 'dc';
export type JourneyFlow = { on: boolean; speed: number; color: 'mark' | 'violet' | 'court' | 'red' };

/**
 * Tốc độ và màu của 4 tuyến tín hiệu trên đường đi request.
 * Server càng xa (RTT lớn) thì tuyến cáp biển chạy càng chậm; khi giữ kết nối (keep-alive)
 * từ request thứ 2 trở đi thì tuyến DNS nghỉ vì không cần hỏi lại địa chỉ.
 */
export function journeyFlowProfile(place: Place, keep: boolean, sent: number): Record<JourneyChannel, JourneyFlow> {
  const reuse = keep && sent > 1;
  const rtt = PLACES[place].rtt;
  // Tốc độ hiển thị tỷ lệ nghịch mượt theo RTT: VN (10ms) nhanh, SG (40ms) vừa, US (200ms) chậm.
  const subseaSpeed = rtt <= 15 ? 3.2 : rtt <= 60 ? 1.85 : 0.85;
  const subseaColor: JourneyFlow['color'] = sent > 1 ? (keep ? 'court' : 'red') : 'mark';
  return {
    wifi: { on: true, speed: 1.7, color: 'mark' },
    dns: { on: !reuse, speed: sent === 0 ? 0.9 : 1.9, color: 'violet' },
    subsea: { on: true, speed: subseaSpeed, color: subseaColor },
    dc: { on: true, speed: 2.8, color: 'court' },
  };
}
