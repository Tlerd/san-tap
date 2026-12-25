WITH total AS (
  SELECT court_id, customer, SUM(price) AS total
  FROM booking
  WHERE status = 'CONFIRMED'
  GROUP BY court_id, customer
), ranked AS (
  SELECT court_id, customer, total,
         ROW_NUMBER() OVER (PARTITION BY court_id ORDER BY total DESC, customer) AS rn
  FROM total
)
SELECT court_id, customer, total FROM ranked
WHERE rn <= 2
ORDER BY court_id, rn;
