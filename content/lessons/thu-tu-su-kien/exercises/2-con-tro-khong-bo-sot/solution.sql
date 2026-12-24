SELECT id, booking_id, type
FROM events
WHERE xact_id < (SELECT xmin FROM snapshot)
  AND (xact_id, id) > (SELECT last_xact, last_id FROM cursor_pos WHERE name = 'mailer')
ORDER BY xact_id, id
LIMIT 3;
