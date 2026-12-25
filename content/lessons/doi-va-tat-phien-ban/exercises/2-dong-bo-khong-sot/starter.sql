SELECT id, status, updated_at, 0 AS deleted
FROM booking
WHERE venue_id = 1
  AND updated_at > 1000
  AND deleted_at IS NULL
ORDER BY updated_at;
