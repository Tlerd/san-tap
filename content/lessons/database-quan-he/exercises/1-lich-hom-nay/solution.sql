SELECT c.name, b.customer, b.start_at
FROM booking b
JOIN court c ON c.id = b.court_id
JOIN venue v ON v.id = c.venue_id
WHERE v.name = 'An Phú'
  AND b.status = 'CONFIRMED'
  AND b.start_at >= '2026-11-20'
  AND b.start_at < '2026-11-21'
ORDER BY b.start_at, c.name;
