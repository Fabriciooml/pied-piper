# 9. Public exposure and hardening

Status: app side built and tested (backend 77 tests). The `davros` side is drafted: the owner already added the public Traefik route (admin paths left out of the match), and `PUBLIC_HOSTS` is added to the Deployment. **Not live:** `carnaval.fabriciooml.dev` has no DNS record yet, which is the last step (`make apply-cloudflare` in `davros`, a REAL change).

Go-live order, because the hostname becomes reachable the moment DNS exists:
1. Push this repo so the hardened image rolls out.
2. Commit and push `davros` (pull first, the image bot commits too).
3. Only then run `make apply-cloudflare`.
4. Check from outside: `/api/admin/accounts`, `/admin`, `/metrics`, `/docs` all 404; security headers present; the map and fonts load in a browser (the Content Security Policy allows only OpenFreeMap tiles and Google Fonts).

What was built: admin paths, `/metrics` answer 404 on any host in `PUBLIC_HOSTS` (the LAN host and Prometheus are unaffected); rate limits per visitor address (login and invite links 10 per 5 minutes, any change 120 per minute, using `CF-Connecting-IP` behind Cloudflare); security headers including a Content Security Policy and HSTS over HTTPS; the API docs are closed; the login cookie is HttpOnly, Secure, SameSite=Lax, limited to `/auth`. Reviewed: no secret-like files tracked, and no keys or personal data in the repo or history.

Gate before any link goes outside the LAN.

## Scope
- Public host `carnaval.<domain>`: `public_apps` entry in `terraform/cloudflare` and an IngressRoute match.
- Admin paths return 404 on the public host and work only on `carnaval.local.<domain>`.
- Rate limiting on login and write endpoints, security headers, and cookie flags checked.
- Google keys: nothing to restrict, since the app no longer uses any (the map is OpenFreeMap; slice 7 uses straight-line estimates).
- Review that no personal data (CPFs) or secrets are in the repo or the image.

## Acceptance criteria
- The public host serves the map and view-by-link Roteiros, and 404s every Admin route.
- A write without a session is rejected on both hosts.
- The Cloudflare and cluster changes were approved explicitly before applying.
