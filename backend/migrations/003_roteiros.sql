-- A Roteiro is a shared, titled list of Desfiles for one Edição. Its id is unguessable: it is the link.
CREATE TABLE roteiro (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title         TEXT        NOT NULL,
    edition_year  INTEGER     NOT NULL,
    created_by    UUID        NOT NULL REFERENCES account (id),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by    UUID        NOT NULL REFERENCES account (id),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- An entry points at a Desfile by its PBH id, which is stable across Snapshots.
CREATE TABLE roteiro_entry (
    id          SERIAL PRIMARY KEY,
    roteiro_id  UUID    NOT NULL REFERENCES roteiro (id) ON DELETE CASCADE,
    pbh_id      INTEGER NOT NULL,
    position    INTEGER NOT NULL,
    note        TEXT    NOT NULL DEFAULT '',
    done        BOOLEAN NOT NULL DEFAULT false,
    done_by     UUID REFERENCES account (id),
    added_by    UUID    NOT NULL REFERENCES account (id),
    added_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (roteiro_id, pbh_id)
);
CREATE INDEX roteiro_entry_order ON roteiro_entry (roteiro_id, position);
