SELECT o.id, 'khac'
FROM booking_old o
JOIN booking_new n ON n.id = o.id
WHERE n.status <> o.status OR n.price <> o.price
ORDER BY 1;
