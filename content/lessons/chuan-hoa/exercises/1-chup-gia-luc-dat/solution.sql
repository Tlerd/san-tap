UPDATE booking
SET price = (
  SELECT p.price FROM court_price p
  WHERE p.court_id = booking.court_id AND p.valid_from <= booking.created_at
  ORDER BY p.valid_from DESC
  LIMIT 1
)
WHERE price IS NULL;
