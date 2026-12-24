UPDATE outbox SET status = 'sending'
WHERE id IN (
  SELECT o.id FROM outbox o
  WHERE o.status = 'pending'
    AND NOT EXISTS (SELECT 1 FROM suppression s WHERE s.email = o.email)
  ORDER BY o.priority, o.id
  LIMIT 3
);
