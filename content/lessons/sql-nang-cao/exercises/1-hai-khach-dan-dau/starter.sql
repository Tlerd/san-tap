-- Gợi ý: hai tầng. Câu này mới lấy 2 dòng cho cả bảng.
SELECT court_id, customer, SUM(price)
FROM booking
GROUP BY court_id, customer
ORDER BY SUM(price) DESC
LIMIT 2;
