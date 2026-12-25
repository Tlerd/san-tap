SELECT b.id,
       CASE WHEN u.role = 'customer' THEN NULL ELSE b.phone END AS phone
FROM booking b
JOIN court c ON c.id = b.court_id
JOIN venue v ON v.id = c.venue_id
JOIN user u ON u.id = 7
WHERE (u.role = 'customer' AND b.customer_id = u.id)
   OR (u.role = 'staff' AND v.id = u.venue_id)
   OR (u.role = 'owner' AND v.owner_id = u.id)
ORDER BY b.id;
