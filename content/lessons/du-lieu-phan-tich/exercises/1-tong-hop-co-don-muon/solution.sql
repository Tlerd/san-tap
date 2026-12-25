DELETE FROM daily_revenue
WHERE day IN (SELECT play_date FROM booking WHERE updated_at > (SELECT watermark FROM etl_state));

INSERT INTO daily_revenue (day, venue_id, amount)
SELECT play_date, venue_id, SUM(amount)
FROM booking
WHERE status = 'CONFIRMED'
  AND play_date IN (SELECT play_date FROM booking WHERE updated_at > (SELECT watermark FROM etl_state))
GROUP BY play_date, venue_id;

UPDATE etl_state
SET watermark = COALESCE((SELECT MAX(updated_at) FROM booking), watermark);
