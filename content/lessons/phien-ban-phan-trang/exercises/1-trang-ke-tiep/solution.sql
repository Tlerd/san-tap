SELECT id, created_at FROM booking
WHERE status = 'PENDING'
  AND (created_at, id) > ('2026-12-24T09:00:00Z', 103)
ORDER BY created_at, id
LIMIT 3;
