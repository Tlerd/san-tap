-- Chèn thêm tổng mới, không đụng dòng cũ và tính cả đơn chưa thu tiền.
INSERT INTO daily_revenue (day, venue_id, amount)
SELECT play_date, venue_id, SUM(price_total)
FROM booking
WHERE play_date = '2026-12-20' AND status = 'CONFIRMED'
GROUP BY play_date, venue_id
ON CONFLICT DO NOTHING;
