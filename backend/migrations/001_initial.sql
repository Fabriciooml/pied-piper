-- A Snapshot is one import run of the official PBH data. Rows of every successful Snapshot are kept.
CREATE TABLE snapshot (
    id             SERIAL PRIMARY KEY,
    edition_year   INTEGER     NOT NULL,
    source         TEXT        NOT NULL,   -- which layer or file it came from
    started_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    finished_at    TIMESTAMPTZ,
    status         TEXT        NOT NULL CHECK (status IN ('running', 'ok', 'failed')),
    desfile_count  INTEGER,
    content_hash   TEXT,                   -- same hash as the previous Snapshot means PBH changed nothing
    error          TEXT
);
CREATE INDEX snapshot_latest_ok ON snapshot (finished_at DESC) WHERE status = 'ok';

-- A Bloco is identified by its normalized name, so Tags and merges survive between editions (ADR 0001).
CREATE TABLE bloco (
    id        SERIAL PRIMARY KEY,
    name_key  TEXT NOT NULL UNIQUE,
    name      TEXT NOT NULL                -- most recent spelling from PBH
);

CREATE TABLE desfile (
    snapshot_id   INTEGER NOT NULL REFERENCES snapshot (id) ON DELETE CASCADE,
    pbh_id        INTEGER NOT NULL,        -- ID_ATIVIDADE, stable across Snapshots
    bloco_id      INTEGER NOT NULL REFERENCES bloco (id),
    date          DATE    NOT NULL,
    time          TEXT    NOT NULL,        -- HH:MM, local time
    address       TEXT    NOT NULL,
    neighborhood  TEXT    NOT NULL,
    lat           DOUBLE PRECISION NOT NULL,
    lng           DOUBLE PRECISION NOT NULL,
    PRIMARY KEY (snapshot_id, pbh_id)
);
CREATE INDEX desfile_date ON desfile (snapshot_id, date);
