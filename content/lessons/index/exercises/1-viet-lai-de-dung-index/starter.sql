SELECT start_at, customer
FROM booking
WHERE court_id = 3 AND date(start_at) = '2026-11-20'
ORDER BY start_at;
