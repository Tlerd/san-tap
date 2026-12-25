CREATE TABLE game_player (
  game_id INTEGER NOT NULL REFERENCES game(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id),
  status  TEXT NOT NULL CHECK (status IN ('ACTIVE', 'LEFT')),
  PRIMARY KEY (game_id, user_id)
);
