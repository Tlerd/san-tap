INSERT INTO idempotency (customer_id, key, fingerprint, status, response, expires_at)
VALUES (7, 'k1', 'f-new', 'in_progress', NULL, 4600)
ON CONFLICT (customer_id, key) DO UPDATE SET
  fingerprint = excluded.fingerprint,
  status = excluded.status,
  response = NULL,
  expires_at = excluded.expires_at
WHERE idempotency.status = 'completed' AND idempotency.expires_at <= 1000;
