// Sửa hai hàm này.
export function setCourtPrice(venues, courtId, price) {
  for (const venue of venues) {
    for (const court of venue.courts) {
      if (court.id === courtId) court.price = price;
    }
  }
  return venues;
}

export function byPrice(courts) {
  return courts.sort((a, b) => a.price - b.price);
}
