WITH RECURSIVE slot(court_id, m, closes) AS (
  SELECT id, opens_min, closes_min FROM court WHERE opens_min + 30 <= closes_min
  UNION ALL
  SELECT court_id, m + 30, closes FROM slot WHERE m + 60 <= closes
)
SELECT s.court_id, s.m
FROM slot s
WHERE NOT EXISTS (
  SELECT 1 FROM booking b
  WHERE b.court_id = s.court_id
    AND b.status IN ('PENDING', 'CONFIRMED')
    AND b.start_min < s.m + 30
    AND b.end_min > s.m
)
ORDER BY s.court_id, s.m;
