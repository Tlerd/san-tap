SELECT court_id, price
FROM row_version
WHERE xmax IS NULL
ORDER BY court_id;
