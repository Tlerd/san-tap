WITH deadline AS (
  SELECT run_id, wake_at AS at FROM timer
  UNION ALL
  SELECT run_id, expires_at FROM wait
)
SELECT v.version,
       COUNT(DISTINCT r.id),
       MAX(d.at),
       COUNT(r.id) = 0 AND v.accepts_new = 0
FROM def_version v
LEFT JOIN run r ON r.version = v.version AND r.status NOT IN ('done', 'failed')
LEFT JOIN deadline d ON d.run_id = r.id
GROUP BY v.version, v.accepts_new
ORDER BY v.version;
