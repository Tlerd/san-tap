SELECT 'transfer' AS loai, transfer_id AS id, SUM(amount) AS lech
FROM entry
GROUP BY transfer_id
HAVING SUM(amount) <> 0
UNION ALL
SELECT 'wallet', w.id, w.balance - COALESCE(SUM(e.amount) FILTER (WHERE t.status = 'posted'), 0)
FROM wallet w
LEFT JOIN entry e ON e.wallet_id = w.id
LEFT JOIN transfer t ON t.id = e.transfer_id
GROUP BY w.id, w.balance
HAVING w.balance <> COALESCE(SUM(e.amount) FILTER (WHERE t.status = 'posted'), 0);
