CREATE TABLE IF NOT EXISTS scores (
  entry INTEGER PRIMARY KEY,
  id TEXT NOT NULL UNIQUE,
  version TEXT NOT NULL,
  years INTEGER NOT NULL,
  nickname TEXT NOT NULL,
  company TEXT NOT NULL,
  cents INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS scores_board
  ON scores(version, years, cents DESC, entry);
