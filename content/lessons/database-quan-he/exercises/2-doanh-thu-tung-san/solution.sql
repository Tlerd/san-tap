SELECT c.name, COUNT(b.id), COALESCE(SUM(b.price), 0)
FROM court c
JOIN venue v ON v.id = c.venue_id
LEFT JOIN booking b ON b.court_id = c.id AND b.status = 'CONFIRMED'
WHERE v.name = 'An Phú'
GROUP BY c.id, c.name
ORDER BY c.id;
