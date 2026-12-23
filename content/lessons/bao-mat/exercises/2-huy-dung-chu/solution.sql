UPDATE booking SET status = 'CANCELLED'
WHERE id = 100
  AND status IN ('PENDING', 'CONFIRMED')
  AND EXISTS (
    SELECT 1 FROM court c
    JOIN venue v ON v.id = c.venue_id
    WHERE c.id = booking.court_id AND v.owner_id = 7
  );
