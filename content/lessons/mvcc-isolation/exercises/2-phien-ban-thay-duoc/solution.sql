SELECT v.court_id, v.price
FROM row_version v
JOIN tx_log c ON c.xid = v.xmin
CROSS JOIN snapshot s
LEFT JOIN tx_log d ON d.xid = v.xmax
WHERE c.commit_seq <= s.seq
  AND (d.commit_seq IS NULL OR d.commit_seq > s.seq)
ORDER BY v.court_id;
