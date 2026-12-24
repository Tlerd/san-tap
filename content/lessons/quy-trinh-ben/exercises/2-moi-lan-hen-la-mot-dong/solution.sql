WITH RECURSIVE slot(job, every_sec, at) AS (
  SELECT j.name, j.every_sec, MAX(r.scheduled_for) + j.every_sec
  FROM job j
  JOIN job_run r ON r.job = j.name
  GROUP BY j.name, j.every_sec
  UNION ALL
  SELECT job, every_sec, at + every_sec FROM slot WHERE at + every_sec <= 3600
)
INSERT INTO job_run (job, scheduled_for, status)
SELECT job, at, 'pending' FROM slot WHERE at <= 3600
ON CONFLICT DO NOTHING;
