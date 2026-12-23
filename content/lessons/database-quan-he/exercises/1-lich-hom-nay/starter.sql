SELECT c.name, b.customer, b.start_at
FROM booking b
JOIN court c ON c.id = b.court_id;
