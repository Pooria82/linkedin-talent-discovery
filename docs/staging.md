# Synthetic staging runbook

**Scope** Local validation is complete when the checks in [the release record](frontend-redesign.md) pass. Connecting a provider, publishing images, enabling an endpoint, changing DNS or spending credits requires separate authorization. No PaastaCloud configuration, price, URL or feature support is assumed here.

## Rehearse locally

Use a local Docker daemon and a new Compose project reserved for synthetic testing. Keep shell overrides unset. The smoke script expects exactly the project name and port below, restarts its backend, copies its database into a temporary directory, and tests a restore in a separate container. Never point it at another environment.

```sh
docker compose -p siberianqa --env-file .env.demo.example -f compose.demo.yml config
docker compose -p siberianqa --env-file .env.demo.example -f compose.demo.yml up --build -d --wait --wait-timeout 90
docker compose -p siberianqa --env-file .env.demo.example -f compose.demo.yml ps
docker compose -p siberianqa --env-file .env.demo.example -f compose.demo.yml exec -T frontend nginx -t
python scripts/smoke.py
```

Open [the demo](http://127.0.0.1:14301). Verify 300 candidates, 121 results for Python, 72 with both Python and SQL selected as skills and no import control. The local HTTP binding is loopback-only. For local shutdown use `docker compose -p siberianqa --env-file .env.demo.example -f compose.demo.yml down`. Preserve the named volume.

## Questions before spending any credit

Get written answers or current plan details from the provider **before** authorizing provisioning. Record the date, currency, included allowances, minimum billable intervals, renewal policy and a spending cap.

- Can the platform accept two prebuilt images by digest or separate sanitized Dockerfile contexts? Does it implement Compose networks, named storage, health-based dependencies, resource limits and restart policy, or require two service definitions? Which CPU architecture is available?
- Can the API be private with no route from the Internet, restricted to the web service and internal probes, with egress disabled? What private DNS name, port, resolver, IPv4 support and TTL apply across restarts? Can the frontend bind container port 8080 as UID 101?
- Can one persistent POSIX volume mount at `/app/data` for UID/GID 10001, retain data across releases, support same-directory rename and provide snapshots and restores? Can deployments avoid overlapping database writers and avoid multiple replicas?
- Does the HTTPS edge terminate and renew certificates, redirect HTTP, restrict hostnames and set HSTS? Can it restrict reviewers, enforce limits by verified client IP, strip spoofed forwarding headers and omit request URLs, queries and bodies from logs? What access and retention rules apply to logs, secrets and backups?
- Which CPU/RAM tiers, startup grace periods, container build budgets and limits apply? Can an operator see health and memory usage, retrieve sanitized logs, roll back to prior image digests and remount a previous snapshot?
- Obtain the **combined monthly total** for one backend, one frontend, storage, snapshots, build minutes, registry, egress, access logging, TLS, taxes and any overlapping rollback capacity. Include recurring cost after promotional credits expire. No price has been verified.

Stop if the only available option exposes the API, requires a full unreviewed repository upload, or cannot protect storage, logs or HTTPS. Resolve these constraints and obtain approval first.

## Configuration contract

The reference files are [compose.demo.yml](../compose.demo.yml), [.env.demo.example](../.env.demo.example), the [API Dockerfile](../backend/Dockerfile) and the [frontend Dockerfile](../frontend/Dockerfile). The example file supplies local overrides. The safety settings are explicit in Compose. Avoid inheriting development environment files.

| Component | Setting | Required value or purpose |
| --- | --- | --- |
| API | `DEMO_MODE`, `SEARCH_ENGINE` | `true` and `database`. No ES connection, discovery or engine override. |
| API | `DATABASE_URL` | `sqlite:////app/data/demo.db` on a new, dedicated persistent volume. |
| API | `DEFAULT_DATASET_PATH` | `/app/synthetic.json` produced by the image build. |
| API | `BACKEND_CORS_ORIGINS`, `LOG_LEVEL` | `[]` and `WARNING`. Demo rejects cross-origin access. No browser credentials or app secrets are required. |
| Web | `API_UPSTREAM` | Trusted internal `hostname:port` only. Local value `backend:8000`. Validate the actual internal name before use. No scheme, path, spaces or interpolation. |
| Web | `NGINX_ENTRYPOINT_LOCAL_RESOLVERS` | `1`. Official image startup reads the container resolvers. The template uses IPv4 resolution with 15-second validity. |
| Web | `READ_ONLY`, `MAX_BODY` | `1` and `1k`. API writes are denied before forwarding. Ingestion is also absent from FastAPI. |
| Web build | `PUBLIC_ORIGIN` | HTTPS origin without trailing slash for canonical links, social previews, sitemap and robots. The local default is `http://127.0.0.1:14301`. Rebuild when it changes. |
| Web runtime | `8080` | Listen as the unprivileged Nginx user. Allow writes to `/etc/nginx/conf.d`, `/var/cache/nginx` and `/tmp` for the configuration, buffers and PID file. |
| Local host | `DEMO_PORT` | `14301` bound to `127.0.0.1`. A provider ingress must target the web container internally. |

Nginx serves the SPA at the origin root, caches hashed assets and proxies `/api/`. It discards cookies, authorization and incoming forwarding headers. Uvicorn trusts no proxy headers and disables access logs. Nginx enforces 8 requests/sec per directly connected peer with burst 30, so an intermediary may share that budget across users. Put per-client throttling at the trusted provider edge. The API also caps demo traffic at 600 requests/minute per process, except its own live and ready probes. Never trust a client-supplied forwarding header. The app has no login or cookies. Use managed edge access if staging should be private. Keep any credentials in the provider secret manager and out of build arguments, Vite variables, images and logs.

The SPA shell returns `no-cache`. Hashed assets use a one-year immutable policy. Icons, manifest, theme script, sitemap, social preview and robots rules use a one-hour cache. Check the same security headers on these routes, the SPA fallback and errors. The application handles unknown pages with a client-side 404 and `noindex` after the shell loads. A missing hashed bundle returns a real HTTP 404. Preserve the same-origin script policy, frame denial, MIME sniffing protection, disabled device APIs and referrer restrictions at the edge.

Only successful demo reads of search, autocomplete, facets and profile details are publicly cacheable. They use a 60-second lifetime and 300 seconds of stale-while-revalidate. Preserve query strings, weak ETags and `Vary: Accept-Encoding`. An unchanged conditional read returns 304. Health probes, API errors and development API responses use `no-store`. For private installations disable shared edge caching outside access controls. Verify `/explore/results`, `/profiles/demo-001`, `/shortlist`, `/404`, `/manifest.webmanifest` and `/og-image.png` after a hard refresh. Check that the generated URLs use the approved origin.

Probe the private API directly when possible. Use a startup grace period of at least 30 seconds for an initial trial. Docker health checks use 15-second intervals and three retries. A failed health check alone does not force Docker Compose to restart a running process.

| Probe | Expected result |
| --- | --- |
| Web `GET /healthz` | 200 from Nginx. Does not verify the API. |
| API `GET /api/v1/live` | 200 when the process can respond. |
| API `GET /api/v1/ready` | 200 only with readable FTS and 300 profiles in demo mode. A broken index returns 503 or startup fails. |
| API `GET /api/v1/health` | SQLite healthy, ES disabled, demo true, ingestion false. Excludes operational telemetry in demo mode. |

## Steps after separate authorization

1. Freeze the reviewed revision. Run the complete local checks, record the two exact image digests, lockfile revisions and test report. Retain the previous pair and its matching snapshot. Never upload the full checkout or `.git`. Prefer reviewed, scanned image artifacts. If provider builds are necessary, export only the allowlisted inputs in each service's `.dockerignore` and inspect the resulting archives. Exclude all legacy files, tests, local databases, secrets and caches.
2. Select the least expensive supported tiers that satisfy the measured [resource envelope](verification.md). Provision a private network and one new volume. Confirm ownership using a one-time platform volume initialization operation if required. Avoid world-write permissions. Use a read-only API root filesystem, a writable mount at `/app/data`, dropped capabilities, no privilege escalation and one Uvicorn process. Keep a single replica. The web image needs writable configuration and cache paths for the Nginx entrypoint.
3. Start the private API on port 8000 with the contract above. Do not mount any host directory from this checkout. Confirm the direct probes, the exact row count and an FTS query. If it refuses the fixture or database, quarantine the volume and check the matching revision. Never bypass the integrity checks.
4. Start the web service on port 8080 with the verified internal upstream. Check `nginx -t`, `/healthz`, proxied readiness and SPA refresh. Confirm API DNS resolution again after recreating the backend. Route only the web service through managed HTTPS on an approved staging hostname. Keep HTTP redirected and HSTS scoped to the approved hostname.
5. Before sharing access, verify that port 8000 and any database service have no public route. Confirm the synthetic label, counts, filters, profile, export, keyboard navigation and mobile layout. Verify that `POST /api/v1/ingest` is denied and `/api/v1/metrics` and `/api/v1/openapi.json` are unavailable. Inspect security headers, certificate, redirect, access restrictions, resource usage and redacted provider logs. Use synthetic input only. Perform one controlled restart and compare the database hash. Stop traffic and roll back on a failed privacy or readiness check.

## Backup, restore and rollback

The demo volume belongs to this image revision. The application builds a temporary index, checks it, atomically publishes it and opens it immutable. It never writes to the approved file while serving. There must be no WAL, shared memory or journal sidecar. Do not edit the database while the process is running.

1. Before an upgrade, stop incoming requests, confirm there are no other writers and stop the API for a consistent storage snapshot. Keep the existing volume intact. Record the image pair, SHA-256 of `demo.db`, the fixture revision and the snapshot ID together. Encrypt backups and restrict operator access.
2. For a local copy of the validated immutable demo, use `docker compose -p siberianqa --env-file .env.demo.example -f compose.demo.yml cp backend:/app/data/demo.db ./demo-backup.db` in a private working area. Verify with `Get-FileHash ./demo-backup.db -Algorithm SHA256` or `sha256sum demo-backup.db`. The smoke check rehearses the copy and restore in a temporary directory. This single-file procedure is specific to the immutable demo.
3. Restore only a verified backup into a **new empty** volume as `demo.db` owned by 10001:10001. Check the stored hash before mounting. With no valid backup, use a separate empty volume to regenerate the known synthetic index from the matching image. Never delete or overwrite a failed volume as part of recovery.
4. Start the matching backend first and check ready, 300 profiles and 121 Python hits. Bring up the matching frontend and check the proxy, label and restricted routes. For rollback, select the previous image pair and its retained snapshot, run the same checks, then restore routing. Keep the failed revision isolated for review.

## Optional Elasticsearch

Only the separate local development stack uses an unauthenticated Elasticsearch server. Any future hosted search service needs a separate design, approval and cost estimate for private routing, authenticated TLS with certificate verification, least-privilege index credentials, key rotation, JVM heap and filesystem cache, replicas, backups, monitoring and index synchronization. Test mappings and fallback before considering a migration. The initial staging profile needs none of these services.
