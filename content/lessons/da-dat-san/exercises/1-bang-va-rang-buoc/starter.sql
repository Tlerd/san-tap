CREATE TABLE booking (
  id          INTEGER PRIMARY KEY,
  court_id    INTEGER,
  customer_id INTEGER,
  start_min   INTEGER,
  end_min     INTEGER,
  price       INTEGER,
  status      TEXT,
  idem_key    TEXT
);
