SELECT id, customer
FROM booking
WHERE court_id = 3 AND (start_at, id) < ('2026-12-10 19:00', 50)
ORDER BY start_at DESC, id DESC
LIMIT 3;
