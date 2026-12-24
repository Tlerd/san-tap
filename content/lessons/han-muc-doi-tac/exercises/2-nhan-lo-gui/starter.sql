UPDATE outbox SET status = 'sending'
WHERE id IN (SELECT id FROM outbox WHERE status <> 'sent' ORDER BY id LIMIT 3);
