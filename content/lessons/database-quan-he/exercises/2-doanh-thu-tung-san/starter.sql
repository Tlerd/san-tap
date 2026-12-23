SELECT c.name, COUNT(*), SUM(b.price)
FROM court c
JOIN booking b ON b.court_id = c.id
GROUP BY c.name;
