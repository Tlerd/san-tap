export function setCourtPrice(venues, courtId, price) {
  const changes = (c) => c.id === courtId && c.price !== price;
  if (!venues.some((v) => v.courts.some(changes))) return venues;
  return venues.map((venue) =>
    venue.courts.some(changes)
      ? { ...venue, courts: venue.courts.map((c) => (changes(c) ? { ...c, price } : c)) }
      : venue,
  );
}

export function byPrice(courts) {
  return courts.toSorted((a, b) => a.price - b.price);
}
