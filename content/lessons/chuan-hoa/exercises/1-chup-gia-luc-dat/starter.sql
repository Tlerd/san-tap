-- Câu này đang lấy giá mới nhất, bất kể đơn được tạo lúc nào.
UPDATE booking
SET price = (
  SELECT price FROM court_price
  WHERE court_price.court_id = booking.court_id
  ORDER BY valid_from DESC
  LIMIT 1
);
