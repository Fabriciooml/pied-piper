# 2. Deploy to homelab (LAN only)

Status: DEPLOYED to the homelab on 2026-12-26 (LAN). Verified: image published, pod ready, `carnaval.local.fabriciooml.dev` serves 2026 data from Postgres, Prometheus scrapes `/metrics`.

Earlier notes: the in-repo half is done (Dockerfile, `.github/workflows/publish-image.yml`, `/metrics` via prometheus-component, image tested locally). The `davros` manifests are written and pass `make test` there, but are not applied or committed. Remaining, by the owner: create the GitHub repo and push so the first image publishes, commit and push `davros`, and check Prometheus shows the target as up.

Prove the pipeline early: image build, Flux rollout, ingress, metrics.

## Scope
- Dockerfile producing one image, published to `ghcr.io/fabriciooml/pied_piper:main` by CI.
- Manifests in the `davros` repo: namespace, Deployment, Service, IngressRoute on `carnaval.local.<domain>`, `image.yaml` for Flux image automation, and `tests/test.sh`.
- `/metrics` endpoint via the prometheus component, and a scrape config in the monitoring stack.
- Add the app to `kubernetes/apps/kustomization.yaml` and run `make wiki-catalog`.

## Acceptance criteria
- Pushing to `main` rolls the pod without manual steps.
- `make test` passes in `davros`.
- The slice 1 map loads over HTTPS on the LAN host.
- Prometheus shows the target as up.
- No public DNS or tunnel entry exists yet.
