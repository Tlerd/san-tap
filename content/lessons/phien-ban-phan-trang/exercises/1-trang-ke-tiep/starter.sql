SELECT id, created_at FROM booking
WHERE status = 'PENDING'
ORDER BY created_at
LIMIT 3 OFFSET 3;
