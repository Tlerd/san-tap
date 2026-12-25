-- Trang 2 kiểu OFFSET: đơn mới chèn vào sẽ làm trang bị lệch.
SELECT id, customer
FROM booking
WHERE court_id = 3
ORDER BY start_at DESC, id DESC
LIMIT 3 OFFSET 3;
