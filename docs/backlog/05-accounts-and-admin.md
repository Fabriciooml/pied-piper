# 5. Accounts and Admin

Status: built and tested (backend 29 tests, frontend 19, and a live run of the full invite flow). Logins use fastapi-component's JWT plugin; the login field the plugin calls "email" holds the username. Not deployed yet: it needs `JWT_SECRET_KEY` in the cluster secret first (`make pied-piper-setup` in `davros`), then the first admin from `python -m pied_piper.create_admin`.

Invite-only accounts and a minimal Admin page.

## Scope
- Admin role. The first Admin is created by an out-of-band command, with no public signup.
- Admin creates an Invite (magic link, single use, expiring). The invitee picks a username and password. Passwords hashed with a modern algorithm.
- Login, logout, session cookie (HttpOnly, Secure, SameSite).
- Admin page: list accounts, create Invite, "pull now" button, last import status.
- All `/admin` and `/api/admin` paths are separable by host for slice 9.

## Acceptance criteria
- An Invite works exactly once and expires.
- Non-admins get 403 on Admin routes.
- "Pull now" triggers an import and shows the result.
- Login attempts are rate limited.
- Tests cover Invite reuse, expiry and role checks.
