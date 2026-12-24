BEGIN;

UPDATE view_event SET batch = 1 WHERE batch IS NULL;

INSERT INTO venue_stat (venue_id, views)
SELECT venue_id, COUNT(*) FROM view_event WHERE batch = 1 GROUP BY venue_id
ON CONFLICT (venue_id) DO UPDATE SET views = venue_stat.views + excluded.views;

DELETE FROM view_event WHERE batch = 1;

COMMIT;
