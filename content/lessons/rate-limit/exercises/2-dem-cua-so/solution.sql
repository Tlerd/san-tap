INSERT INTO throttle (key, count, window_start)
VALUES ('login:An', 1, 10000)
ON CONFLICT (key) DO UPDATE SET
  count = CASE WHEN window_start <= 9100 THEN 1 ELSE count + 1 END,
  window_start = CASE WHEN window_start <= 9100 THEN 10000 ELSE window_start END;
