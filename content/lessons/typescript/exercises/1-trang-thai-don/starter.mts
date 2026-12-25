export type Booking =
  | { id: string; status: 'pending'; deadline: number }
  | { id: string; status: 'confirmed'; confirmedAt: number }
  | { id: string; status: 'cancelled'; reason: string };

export type Event = { type: 'confirm'; at: number } | { type: 'cancel'; reason: string };

// Sửa hàm này.
export function apply(booking: Booking, event: Event): Booking {
  if (event.type === 'confirm') {
    return { ...booking, status: 'confirmed', confirmedAt: event.at } as Booking;
  }
  return { ...booking, status: 'cancelled', reason: event.reason } as Booking;
}
