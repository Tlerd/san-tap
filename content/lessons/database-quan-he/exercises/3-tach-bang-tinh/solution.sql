INSERT INTO venue (name, phone)
SELECT DISTINCT venue_name, venue_phone FROM sheet;

INSERT INTO court (venue_id, name)
SELECT DISTINCT v.id, s.court_name
FROM sheet s
JOIN venue v ON v.name = s.venue_name;

INSERT INTO booking (court_id, customer, start_at)
SELECT c.id, s.customer, s.start_at
FROM sheet s
JOIN venue v ON v.name = s.venue_name
JOIN court c ON c.venue_id = v.id AND c.name = s.court_name;
