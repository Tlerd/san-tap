-- Đang sinh được các ô, nhưng chưa dừng đúng chỗ và chưa loại ô bận.
WITH RECURSIVE slot(court_id, m, closes) AS (
  SELECT id, opens_min, closes_min FROM court
  UNION ALL
  SELECT court_id, m + 30, closes FROM slot WHERE m < closes
)
SELECT court_id, m FROM slot
ORDER BY court_id, m;
