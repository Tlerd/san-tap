INSERT INTO booking (court_id, start_min, end_min, customer, status)
SELECT 3, 1140, 1200, 'Bình', 'PENDING'
WHERE NOT EXISTS (
  SELECT 1 FROM booking
  WHERE court_id = 3
    AND status IN ('PENDING', 'CONFIRMED')
    AND start_min < 1200
    AND end_min > 1140
);
