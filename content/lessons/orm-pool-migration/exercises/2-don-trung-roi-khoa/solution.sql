DELETE FROM device
WHERE endpoint IS NOT NULL
  AND id NOT IN (SELECT MAX(id) FROM device WHERE endpoint IS NOT NULL GROUP BY endpoint);
CREATE UNIQUE INDEX device_endpoint_key ON device (endpoint);
