# One image: FastAPI serves the built SPA

The homelab's Flux image automation rolls one moving-tag image per Deployment. Serving the built frontend from FastAPI gives one image, one Deployment and one IngressRoute, instead of the two-image backend/frontend split used by `nosso-mapa`.

## Consequences

- Frontend and backend release together and cannot drift.
- Static files are served by the Python process. If load ever warrants it, putting a CDN or a separate frontend image in front is a contained change.
