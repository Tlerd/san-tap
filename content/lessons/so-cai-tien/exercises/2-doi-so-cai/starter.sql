-- Mới kiểm tra được một nửa: các lần chuyển không cân.
SELECT 'transfer' AS loai, transfer_id AS id, SUM(amount) AS lech
FROM entry
GROUP BY transfer_id
HAVING SUM(amount) <> 0;
