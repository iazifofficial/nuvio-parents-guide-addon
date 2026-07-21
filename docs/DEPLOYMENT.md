# Deployment

## Render (prepared provider)

1. Push this repository to a host you control and create a Render Blueprint from `render.yaml`.
2. Set `PUBLIC_BASE_URL` to the final HTTPS origin, `CORS_ORIGINS` to the exact Nuvio/web origins, and a private contact email.
3. Let Render provision persistent PostgreSQL and the generated admin token.
4. Run `npx prisma migrate deploy` as a pre-deploy command, then `node dist/src/index.js`.
5. Confirm `/health`, `/ready`, `/manifest.json`, `/openapi.json`, and `/configure` over HTTPS.

## Generic Docker host

Build with `docker build -t nuvio-parents-guide .`. Supply all production variables externally. Run migrations once with `docker run --rm ... npx prisma migrate deploy`, then run the image on port 7000 behind an HTTPS reverse proxy. `docker-compose.yml` is intended for local PostgreSQL; replace its development password before any shared environment.

PostgreSQL storage must be persistent. Take encrypted daily logical backups (`pg_dump`), retain multiple restore points, and test restores. Send structured stdout logs to the host's log service, restrict retention, redact IPs where the provider permits, and never log submission bodies or authorization headers.

The liveness path is `/health`; `/ready` verifies database access. CORS is deny-by-default except configured comma-separated origins. Rotate the admin token through the hosting secret store. Scale the API horizontally only after rate limiting is backed by a shared Redis-compatible store; the initial in-process limiter is per instance.
