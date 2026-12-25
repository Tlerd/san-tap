-- Cộng thêm đơn mới vào số cũ: đơn sửa sẽ bị đếm hai lần, đơn hủy không bao giờ được trừ.
INSERT INTO daily_revenue (day, venue_id, amount)
SELECT play_date, venue_id, SUM(amount)
FROM booking
WHERE status = 'CONFIRMED' AND updated_at > (SELECT watermark FROM etl_state)
GROUP BY play_date, venue_id
ON CONFLICT (day, venue_id) DO UPDATE SET amount = daily_revenue.amount + excluded.amount;
