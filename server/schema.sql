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
  outfit TEXT   -- what they wore, as JSON: hat, face accessory and where it sat, cape, wing colour and costume
);
-- Rewards for reaching the top. n counts up, so the game can ask for the ones it hasn't paid out yet.
CREATE TABLE IF NOT EXISTS prizes (
  n    INTEGER PRIMARY KEY AUTOINCREMENT,
  pid  TEXT NOT NULL,
  kind TEXT NOT NULL,   -- easy, medium, hard, all or today
  day  TEXT             -- the day that was won, for today
);
-- How far the daily rewards have been given out: the midnight they're settled up to
CREATE TABLE IF NOT EXISTS settled (
  one  INTEGER PRIMARY KEY CHECK (one = 1),
  upto INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS one_a_day ON prizes (day);
CREATE INDEX IF NOT EXISTS prizes_by_player ON prizes (pid, n);
CREATE INDEX IF NOT EXISTS by_date ON scores (date);
CREATE INDEX IF NOT EXISTS by_level ON scores (level, score DESC, date);
CREATE INDEX IF NOT EXISTS by_score ON scores (score DESC, date);
CREATE INDEX IF NOT EXISTS by_player ON scores (pid, score DESC, date);
