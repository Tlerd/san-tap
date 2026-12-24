DELETE FROM daily_revenue WHERE day = '2026-12-20';
INSERT INTO daily_revenue (day, venue_id, amount)
SELECT play_date, venue_id, SUM(price_total)
FROM booking
WHERE play_date = '2026-12-20' AND status = 'CONFIRMED' AND paid = 1
GROUP BY play_date, venue_id;
