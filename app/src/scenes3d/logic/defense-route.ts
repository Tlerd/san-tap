import { LAYERS, type Guard, type Outcome } from './defense.ts';

/** Các trạm nằm trên đường vào, theo thứ tự. Sao lưu đứng ngoài đường. */
export const ROAD = LAYERS.filter((l): l is Exclude<Guard, 'backup'> => l !== 'backup');

/**
 * Đường vào chia thành ROAD.length + 1 đoạn: đoạn k dừng ngay trước trạm k, đoạn cuối tới dữ liệu.
 * Trả về số đoạn gói tin đi hết. Bị chặn ở trạm k thì đi k + 1 đoạn.
 */
export function segmentsTravelled(out: Outcome): number {
  const k = out.kind === 'stopped' ? (ROAD as readonly Guard[]).indexOf(out.at) : -1;
  return k < 0 ? ROAD.length + 1 : k + 1;
}

/** Ngược lại của đường cong tăng tốc rồi hãm (cubic in-out) trong engine: đi được `f` quãng đường thì đã qua bao nhiêu phần thời gian. */
export function timeAt(f: number): number {
  const x = Math.min(1, Math.max(0, f));
  return x < 0.5 ? Math.cbrt(x / 4) : 1 - Math.cbrt(2 * (1 - x)) / 2;
}
