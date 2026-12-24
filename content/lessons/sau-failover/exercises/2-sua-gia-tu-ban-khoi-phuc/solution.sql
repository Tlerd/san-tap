UPDATE court_price SET price = r.price
FROM restored_price AS r, incident AS i
WHERE court_price.id = r.id
  AND court_price.updated_at = i.script_at
  AND court_price.price = r.price / 10;
