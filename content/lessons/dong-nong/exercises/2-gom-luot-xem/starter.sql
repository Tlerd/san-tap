INSERT INTO venue_stat (venue_id, views)
SELECT venue_id, COUNT(*) FROM view_event WHERE true GROUP BY venue_id
ON CONFLICT (venue_id) DO UPDATE SET views = excluded.views;

DELETE FROM view_event;
