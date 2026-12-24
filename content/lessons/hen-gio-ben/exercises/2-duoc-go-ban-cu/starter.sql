-- Đếm theo timer: đơn chỉ có wait bị bỏ sót, đơn nhiều timer bị đếm nhiều lần.
SELECT r.version, COUNT(*), MAX(t.wake_at), COUNT(*) = 0
FROM run r
JOIN timer t ON t.run_id = r.id
WHERE r.status <> 'done'
GROUP BY r.version
ORDER BY r.version;
