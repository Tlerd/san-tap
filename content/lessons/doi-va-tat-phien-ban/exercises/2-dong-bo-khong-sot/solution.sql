SELECT b.id, b.status, b.updated_at, b.deleted_at IS NOT NULL AS deleted
FROM booking b
JOIN sync_state s ON s.venue_id = b.venue_id
WHERE s.partner = 'erp'
  AND b.updated_at >= s.last_updated_at - 120
ORDER BY b.updated_at, b.id;
