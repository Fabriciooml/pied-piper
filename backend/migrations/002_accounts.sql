-- Accounts exist only through an Admin's Invite. Usernames are unique ignoring case.
CREATE TABLE account (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username       TEXT        NOT NULL,
    password_hash  TEXT        NOT NULL,
    is_admin       BOOLEAN     NOT NULL DEFAULT false,
    is_active      BOOLEAN     NOT NULL DEFAULT true,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX account_username_lower ON account (lower(username));

-- An Invite is a single-use magic link. Only the hash of its secret is stored.
CREATE TABLE invite (
    id          SERIAL PRIMARY KEY,
    token_hash  TEXT        NOT NULL UNIQUE,
    created_by  UUID        NOT NULL REFERENCES account (id),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at  TIMESTAMPTZ NOT NULL,
    used_at     TIMESTAMPTZ,
    used_by     UUID REFERENCES account (id)
);

-- Refresh tokens for logins. Rows of one login share a session_id (see fastapi-component's auth).
CREATE TABLE refresh_token (
    token_hash      TEXT PRIMARY KEY,
    user_id         UUID        NOT NULL REFERENCES account (id) ON DELETE CASCADE,
    session_id      TEXT        NOT NULL,
    expires_at      TIMESTAMPTZ NOT NULL,
    revoked_at      TIMESTAMPTZ,
    revoked_reason  TEXT
);
CREATE INDEX refresh_token_session ON refresh_token (session_id);
