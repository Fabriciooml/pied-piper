-- Tags are unofficial labels that account holders attach to a Bloco (not to one Desfile), so they
-- survive new Snapshots and new editions. An "lgbt" tag can only say "friendly": no tag means unknown.
CREATE TABLE bloco_tag (
    id        SERIAL PRIMARY KEY,
    bloco_id  INTEGER     NOT NULL REFERENCES bloco (id) ON DELETE CASCADE,
    kind      TEXT        NOT NULL CHECK (kind IN ('style', 'lgbt')),
    value     TEXT        NOT NULL,
    added_by  UUID        NOT NULL REFERENCES account (id),
    added_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (bloco_id, kind, value),
    CHECK (kind <> 'lgbt' OR value = 'friendly')
);

-- When an Admin merges two Blocos, the dropped name keeps pointing at the kept Bloco, so the next
-- import does not bring it back.
CREATE TABLE bloco_alias (
    name_key  TEXT    PRIMARY KEY,
    bloco_id  INTEGER NOT NULL REFERENCES bloco (id) ON DELETE CASCADE
);

-- Pairs an Admin said are different Blocos, so they stop showing up as possible duplicates.
CREATE TABLE bloco_not_duplicate (
    low_id   INTEGER NOT NULL REFERENCES bloco (id) ON DELETE CASCADE,
    high_id  INTEGER NOT NULL REFERENCES bloco (id) ON DELETE CASCADE,
    PRIMARY KEY (low_id, high_id),
    CHECK (low_id < high_id)
);
