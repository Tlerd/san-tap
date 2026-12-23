// Luật trạng thái booking theo MONSPORT: chủ sân chỉ xác nhận hoặc từ chối PENDING; khách tự hủy CONFIRMED khi còn từ 6 giờ.
export const STATUSES = ['PENDING', 'CONFIRMED', 'REJECTED', 'EXPIRED', 'CANCELLED'] as const;
export type Status = (typeof STATUSES)[number];
export type Event = 'confirm' | 'reject' | 'expire' | 'cancel' | 'cancelLate' | 'ownerCancel';

export const EVENTS: { id: Event; label: string; to: Status }[] = [
  { id: 'confirm', label: 'Chủ sân xác nhận', to: 'CONFIRMED' },
  { id: 'reject', label: 'Chủ sân từ chối', to: 'REJECTED' },
  { id: 'expire', label: 'Quá hạn xác nhận', to: 'EXPIRED' },
  { id: 'cancel', label: 'Khách hủy (còn từ 6 giờ)', to: 'CANCELLED' },
  { id: 'cancelLate', label: 'Khách hủy (còn dưới 6 giờ)', to: 'CANCELLED' },
  { id: 'ownerCancel', label: 'Chủ sân hủy', to: 'CANCELLED' },
];

export const isFinal = (s: Status) => s === 'REJECTED' || s === 'EXPIRED' || s === 'CANCELLED';

/** null nghĩa là được phép; chuỗi là lý do từ chối. */
export function refusal(from: Status, e: Event): string | null {
  if (isFinal(from)) return `${from} là trạng thái cuối. Khung giờ đã được trả lại, muốn chơi thì đặt booking mới.`;
  if (from === 'PENDING') {
    if (e === 'ownerCancel') return 'Yêu cầu đang chờ xác nhận. Chủ sân phải từ chối, không phải hủy.';
    return null;
  }
  if (e === 'confirm' || e === 'reject') return 'Booking đã xác nhận rồi, không còn chờ quyết định.';
  if (e === 'expire') return 'Hạn xác nhận chỉ áp dụng cho PENDING.';
  if (e === 'cancelLate') return 'Còn dưới 6 giờ: khách không tự hủy được, phải gọi chủ sân.';
  return null;
}

export type State = {
  status: Status;
  confirmedAt: boolean;
  cancelledAt: boolean;
  /** các bước đã đi sai luật, chỉ có khi không đóng gói */
  broken: string[];
  note: string;
  ok: boolean;
};

export const initial: State = { status: 'PENDING', confirmedAt: false, cancelledAt: false, broken: [], note: 'Khách vừa gửi yêu cầu: booking ở PENDING.', ok: true };

const write = (s: State, to: Status): State => ({
  ...s,
  status: to,
  confirmedAt: s.confirmedAt || to === 'CONFIRMED',
  cancelledAt: s.cancelledAt || to === 'CANCELLED',
});

/** Cách đổi nào từ `from` sang `to` là hợp lệ. */
export const legalMove = (from: Status, to: Status) => EVENTS.some((e) => e.to === to && refusal(from, e.id) === null);

export function problems(s: State): string[] {
  const out: string[] = [];
  if (s.status === 'PENDING' && s.confirmedAt) out.push('PENDING nhưng đã có confirmedAt.');
  if (s.status !== 'CANCELLED' && s.cancelledAt) out.push(`${s.status} nhưng đã có cancelledAt.`);
  return out;
}

export function apply(s: State, e: Event, encapsulated: boolean): State {
  const ev = EVENTS.find((x) => x.id === e)!;
  const why = refusal(s.status, e);
  if (why && encapsulated) return { ...s, ok: false, note: `Bị từ chối, vẫn ${s.status}. ${why}` };
  if (why) {
    const move = `${s.status} → ${ev.to}`;
    return { ...write(s, ev.to), ok: false, broken: [...s.broken, move], note: `Đã ghi ${move} dù sai luật. ${why}` };
  }
  return { ...write(s, ev.to), ok: true, note: `Hợp lệ: ${s.status} → ${ev.to} (${ev.label.toLowerCase()}).` };
}

/** Chỉ dùng khi không đóng gói: code bất kỳ gán thẳng status. */
export function setRaw(s: State, to: Status): State {
  if (to === s.status) return { ...s, ok: true, note: `status vốn đã là ${to}.` };
  const move = `${s.status} → ${to}`;
  if (legalMove(s.status, to)) return { ...write(s, to), ok: true, note: `Gán thẳng ${move}. Lần này tình cờ đúng luật.` };
  const risk =
    to === 'CONFIRMED' && isFinal(s.status)
      ? 'Booking "sống lại" trong khi khung giờ có thể đã bán cho người khác.'
      : to === 'PENDING'
        ? 'Chủ sân sẽ được hỏi lại về một yêu cầu đã xử lý.'
        : 'Không luật nào cho phép bước này.';
  return { ...write(s, to), ok: false, broken: [...s.broken, move], note: `Gán thẳng ${move}. ${risk}` };
}
