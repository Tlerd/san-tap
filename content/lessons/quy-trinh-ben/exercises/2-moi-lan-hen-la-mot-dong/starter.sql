-- Chỉ chèn lần hẹn mới nhất, mọi lần lỡ trước đó biến mất.
INSERT INTO job_run (job, scheduled_for, status)
SELECT name, (3600 / every_sec) * every_sec, 'pending'
FROM job
WHERE true
ON CONFLICT DO NOTHING;
