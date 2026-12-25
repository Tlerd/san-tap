CREATE TABLE booking (
  id          INTEGER PRIMARY KEY,
  court_id    INTEGER NOT NULL REFERENCES court(id),
  customer_id INTEGER NOT NULL,
  start_min   INTEGER NOT NULL,
  end_min     INTEGER NOT NULL CHECK (end_min > start_min),
  price       INTEGER NOT NULL CHECK (price >= 0),
  status      TEXT NOT NULL CHECK (status IN ('PENDING', 'CONFIRMED', 'CANCELLED')),
  idem_key    TEXT NOT NULL,
  UNIQUE (customer_id, idem_key)
);

CREATE TRIGGER booking_no_overlap_insert BEFORE INSERT ON booking
WHEN NEW.status <> 'CANCELLED' AND EXISTS (
  SELECT 1 FROM booking WHERE court_id = NEW.court_id AND status <> 'CANCELLED'
    AND start_min < NEW.end_min AND end_min > NEW.start_min)
BEGIN
  SELECT RAISE(IGNORE);
END;

CREATE TRIGGER booking_no_overlap_update BEFORE UPDATE ON booking
WHEN NEW.status <> 'CANCELLED' AND EXISTS (
  SELECT 1 FROM booking WHERE court_id = NEW.court_id AND status <> 'CANCELLED'
    AND start_min < NEW.end_min AND end_min > NEW.start_min AND id <> NEW.id)
BEGIN
  SELECT RAISE(IGNORE);
END;
