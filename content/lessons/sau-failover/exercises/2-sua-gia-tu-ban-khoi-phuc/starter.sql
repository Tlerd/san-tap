-- Bản hiện tại: chép đè mọi giá từ bản khôi phục.
UPDATE court_price SET price = r.price
FROM restored_price AS r
WHERE court_price.id = r.id;
