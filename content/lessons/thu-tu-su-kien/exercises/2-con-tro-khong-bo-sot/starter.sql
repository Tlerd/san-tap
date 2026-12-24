SELECT id, booking_id, type
FROM events
WHERE id > (SELECT last_id FROM cursor_pos WHERE name = 'mailer')
ORDER BY id
LIMIT 3;
