-- The online leaderboard. pid is a scrambled copy of the player's secret key, so the key itself is never stored.
CREATE TABLE IF NOT EXISTS players (
  pid   TEXT PRIMARY KEY,
  name  TEXT NOT NULL,
  thumb TEXT
);
CREATE TABLE IF NOT EXISTS scores (
  id    TEXT PRIMARY KEY,
  pid   TEXT NOT NULL,
  level TEXT NOT NULL,
  score INTEGER NOT NULL,
  date  INTEGER NOT NULL,
  size  TEXT,   -- what they flew with: small, medium or large
  wings TEXT,
  outfit TEXT   -- what they wore, as JSON: hat, face accessory and where it sat, cape and wing colour
);
CREATE INDEX IF NOT EXISTS by_level ON scores (level, score DESC, date);
CREATE INDEX IF NOT EXISTS by_score ON scores (score DESC, date);
CREATE INDEX IF NOT EXISTS by_player ON scores (pid, score DESC, date);
