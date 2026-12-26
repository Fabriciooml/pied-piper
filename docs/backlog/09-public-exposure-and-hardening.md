# 9. Public exposure and hardening

Gate before any link goes outside the LAN.

## Scope
- Public host `carnaval.<domain>`: `public_apps` entry in `terraform/cloudflare` and an IngressRoute match.
- Admin paths return 404 on the public host and work only on `carnaval.local.<domain>`.
- Rate limiting on login and write endpoints, security headers, and cookie flags checked.
- If slice 7 uses the Google Routes API: the server key is restricted to the Routes API, with a billing cap and quota alerts set in Google Cloud. The map itself needs no key.
- Review that no personal data (CPFs) or secrets are in the repo or the image.

## Acceptance criteria
- The public host serves the map and view-by-link Roteiros, and 404s every Admin route.
- A write without a session is rejected on both hosts.
- The Cloudflare and cluster changes were approved explicitly before applying.
