SELECT start_at, customer
FROM booking
WHERE court_id = 3
  AND start_at >= '2026-11-20'
  AND start_at < '2026-11-21'
ORDER BY start_at;
