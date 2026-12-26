-- Run once on a database made before scores kept the size and wings
ALTER TABLE scores ADD COLUMN size TEXT;
ALTER TABLE scores ADD COLUMN wings TEXT;
