UPDATE customer
SET name = 'Đã xóa', phone = NULL, email = NULL,
    deleted_at = COALESCE(deleted_at, '2026-12-25T09:00:00Z')
WHERE id = 7;
UPDATE booking SET contact_phone = NULL WHERE customer_id = 7;
DELETE FROM push_subscription WHERE customer_id = 7;
UPDATE consent SET withdrawn_at = '2026-12-25T09:00:00Z'
WHERE customer_id = 7 AND withdrawn_at IS NULL;
INSERT OR IGNORE INTO erasure_log (customer_id, erased_at) VALUES (7, '2026-12-25T09:00:00Z');
INSERT INTO outbox (event, customer_id)
SELECT 'customer.erased', 7
WHERE NOT EXISTS (SELECT 1 FROM outbox WHERE event = 'customer.erased' AND customer_id = 7);
