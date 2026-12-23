SELECT o.id, CASE WHEN n.id IS NULL THEN 'thieu' ELSE 'khac' END
FROM booking_old o
LEFT JOIN booking_new n ON n.id = o.id AND n.deleted = 0
WHERE n.id IS NULL OR n.status IS NOT o.status OR n.price IS NOT o.price
UNION ALL
SELECT n.id, 'thua'
FROM booking_new n
WHERE n.deleted = 0 AND NOT EXISTS (SELECT 1 FROM booking_old o WHERE o.id = n.id)
ORDER BY 1;
