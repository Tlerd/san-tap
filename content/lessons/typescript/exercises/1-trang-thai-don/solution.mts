export type Booking =
  | { id: string; status: 'pending'; deadline: number }
  | { id: string; status: 'confirmed'; confirmedAt: number }
  | { id: string; status: 'cancelled'; reason: string };

export type Event = { type: 'confirm'; at: number } | { type: 'cancel'; reason: string };

export function apply(booking: Booking, event: Event): Booking {
  if (booking.status === 'cancelled') return booking;
  const { id } = booking;
  if (event.type === 'cancel') return { id, status: 'cancelled', reason: event.reason };
  if (booking.status !== 'pending') return booking;
  return event.at <= booking.deadline
    ? { id, status: 'confirmed', confirmedAt: event.at }
    : { id, status: 'cancelled', reason: 'expired' };
}
