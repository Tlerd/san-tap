-- Đổi tên cột rồi đổi đơn vị. Bản code cũ còn chạy sẽ ra sao?
ALTER TABLE booking RENAME COLUMN price_k TO price_vnd;
UPDATE booking SET price_vnd = price_vnd * 1000;
