-- How long the group plans to stay at a Desfile. PBH gives no end time, so the travel check to the
-- next stop uses this. The default is one hour; any member can change it per entry.
ALTER TABLE roteiro_entry ADD COLUMN stay_minutes INTEGER NOT NULL DEFAULT 60;
