UPDATE outbox SET claimed_until = 1060, attempts = attempts + 1
WHERE status = 'pending';
