ALTER TABLE booking ADD COLUMN price_vnd INTEGER;
UPDATE booking SET price_vnd = price_k * 1000 WHERE price_vnd IS NULL;
