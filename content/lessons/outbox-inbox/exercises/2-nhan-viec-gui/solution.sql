UPDATE outbox SET claimed_until = 1060, attempts = attempts + 1
WHERE id IN (
  SELECT id FROM outbox
  WHERE status = 'pending' AND attempts < 5
    AND (claimed_until IS NULL OR claimed_until <= 1000)
  ORDER BY id
  LIMIT 2
);
