-- Chạy trên dữ liệu thật sẽ thất bại vì còn dòng trùng.
CREATE UNIQUE INDEX device_endpoint_key ON device (endpoint);
