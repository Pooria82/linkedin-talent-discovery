# Verification record • 28 December 2026

**READY FOR STAGING** for the reviewed synthetic, single-replica configuration subject to provider preflight and separate authorization. All local P0 checks below passed. No provider account, credits, DNS, registry publication, remote CI run or deployment was used. This records the pre-redesign staging review on `feature/synthetic-staging` based on `1c933312e5c9b424faa8cf9aca13509883f2d54c`. The original clean `develop`, `origin/develop` and `origin/main` matched. See the [pre-change audit](staging-audit.md), [decision](adr/0004-synthetic-demo.md) and [operating procedure](staging.md).

See the [redesign verification](frontend-redesign.md) for the later UI changes, final measurements and current browser tests.

## Acceptance record

| Priority | Check | Evidence |
| --- | --- | --- |
| P0 | Synthetic data only | Independent generator, 301 rows with one duplicate ID, 300 indexed, 121 Python hits. Missing, modified and foreign seeds, modified rows and sidecars fail startup. Contact-free index, responses and downloads checked. No legacy mount. |
| P0 | No public writes | Direct FastAPI tests exercised multipart, oversized uploads, alternate paths, engine overrides, spoofed headers, rate limits, CORS, diagnostics and error redaction. Nginx independently rejected writes and oversized requests. A unique query marker was absent from Compose logs. |
| P0 | Isolated SQLite | Both services healthy, API root filesystem read-only, UID 10001 can write the mount. No backend host port or ES service. Fresh offline container built a read-only 300-row index. Byte hash and timestamp survived API restart. Copied database restored and queried in another offline container. |
| P0 | Reproducible build | Clean pip install and dependency check, locked npm install, production build, two Docker builds and current audits passed. Final Trivy reports contain zero known findings for each runtime image. |
| P0 | Usable web entry | Nginx syntax, SPA deep link and refresh, static assets, proxied live and ready, security headers, real search, filters, profiles, paging, exports, recovery and responsive browser tests passed. |
| P1 | Search and review | Cancellable requests, one faceted search for the tested Enter flow, live suggestions, individual chips, reset, range control, status, retry and explicit fallback feedback. In-memory comparison and export span pages without server writes. |
| P1 | Accessibility and layout | Keyboard focus and return, reduced and normal motion, dialog nesting, both themes, loading contrast and widths 320, 390, 768, 1024 and 1440. At 390 px the document went from 678 to 390 px. No axe violations in the selected states. |

## Results and exact commands

PowerShell 7 from the repository root unless a directory change is shown. Output redirections to local logs are omitted where incidental. `$w` points to temporary, local audit artifacts. Use a new directory for another rehearsal. Python 3.12.4, Node 24.18.0, npm 11.4.2, Docker Engine 27.0.3 with Linux containers on WSL2, Compose 2.28.1. Frontend Docker builder uses Node 22. Browser checks use Playwright Test 1.66.1, axe integration 4.14.1 and installed headless Chromium. System Chrome with Python Playwright 1.63.0 was also used for inspection and timing.

### Baseline and dependency locks

This section records the initial work on a clean develop checkout. Skip branch creation and dependency compilation on the prepared branch. Use an isolated environment with port 9200 unused for any historical rerun because the original optional live test probes localhost. The new tests explicitly gate this behavior. The setup commands below reproduce the temporary audit environment using uv.

```powershell
$root = (Get-Location).Path
$w = Join-Path $env:TEMP 'siberian-checks-1c93331'
New-Item -ItemType Directory -Force -Path $w | Out-Null
uv venv --python 3.12 "$w\venv"
$py = "$w\venv\Scripts\python.exe"
git status -sb
git ls-remote origin refs/heads/develop refs/heads/main
git switch -c feature/synthetic-staging
git archive --format=zip -o "$w\base.zip" 1c93331 backend frontend
Expand-Archive "$w\base.zip" "$w\base"
Set-Location "$w\base\backend"
uv pip compile requirements.txt -o "$w\base.txt" --python $py
uv pip install --python $py -r "$w\base.txt" pytest-cov==7.1.0 psutil==7.2.2 pip-audit==2.10.1
$env:ELASTICSEARCH_URL = "http://127.0.0.1:1"
& $py -m pytest -q --cov=app
& $py -m pip_audit --disable-pip --no-deps -r "$w\base.txt"
Set-Location "$w\base\frontend"
npm ci
npm audit
npm run build
Set-Location "$root\backend"
uv pip compile --universal --python-version 3.12 runtime.in -o runtime.txt
uv pip compile --universal --python-version 3.12 requirements.in -c runtime.txt -o requirements.txt
Set-Location $root
```

The baseline used a separate Python environment with the resolved base requirements, pytest-cov, psutil and pip-audit. The archive excluded the repository's `data/` directory. The old tests reported **228 passed, 4 skipped, 82%**. Three dataset checks and live ES were skipped. The baseline produced ES connection warnings against a deliberately closed loopback port even with the database selected. No live third-party search was used.

The baseline npm audit reported four packages, one critical, one high and two moderate. The affected tree included Vite, esbuild, semver and source-map-js. Reviewed upstream advisories including [esbuild dev server](https://github.com/advisories/GHSA-67mh-4wv8-2f99), [GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6) and [GHSA-68fv-2mgg-jv7q](https://github.com/advisories/GHSA-68fv-2mgg-jv7q). Updated Vite 5.4.21 to 7.3.8, its React plugin and compatible transitive dependencies with `npm audit fix`. Removed unused auto-animation code. Auditing the resolved Python baseline found no known issues. Dependency ranges and production versus test locks were separated to prevent drift.

### Backend and API

```powershell
python -m venv "$w\clean"
$t = "$w\clean\Scripts\python.exe"
& $t -m pip install --upgrade pip
& $t -m pip install -r backend/requirements.txt
& $t -m pip check
Set-Location backend
& $t -m compileall -q app
& $t -m ruff check app tests ../scripts
& $t -m ruff format --check app tests ../scripts
& $t -m mypy --explicit-package-bases app
& $t -m pytest -q --cov=app --cov-report=term-missing --cov-fail-under=85
Set-Location ..
& $t -m pytest -q backend/tests/test_demo.py
& $py -m pip_audit --disable-pip --no-deps -r backend/requirements.txt
& $py -m pip_audit --disable-pip --no-deps -r backend/runtime.txt
```

Clean installation and compile passed. Ruff passed for 43 files, mypy for 25 application sources. **245 passed, one opt-in ES skip, 85.20% line coverage** in 6.98 seconds. The 14 focused demo tests passed separately. Both Python audits reported zero known vulnerabilities using pip-audit 2.10.1. Its warning about fully hashed requirements remains applicable. The version pins do not verify package hashes. Recheck indexes, image digests, Alpine package availability and advisories at each rebuild.

The tests cover parser formats, sanitization, duplicate indexing, transaction rollback, invalid files, binary content, MIME, size and record limits, missing export inputs, numeric and geographic bounds, stable sort and pagination, suggestions and facets, service failure, engine selection and direct API policy. Most ES checks use mocks. The gated test also passed against a separate live synthetic node as described below.

### UI and Docker

```powershell
Set-Location frontend
npm ci --no-fund
npm audit
npm run lint
npm run format:check
npm run typecheck
npm run build
npx playwright install chromium --only-shell
Set-Location ..
docker compose --env-file .env.demo.example -f docker-compose.yml config -q
docker compose -p siberianqa --env-file .env.demo.example -f compose.demo.yml up --build -d --wait --wait-timeout 90
docker compose -p siberianqa --env-file .env.demo.example -f compose.demo.yml ps
docker compose -p siberianqa --env-file .env.demo.example -f compose.demo.yml exec -T frontend nginx -t
docker compose -p siberianqa --env-file .env.demo.example -f compose.demo.yml exec -T frontend find /usr/share/nginx/html
python scripts/smoke.py
Set-Location frontend
npx playwright test -g 'synthetic label|keyboard selection|pending searches|stays aligned|table at 768'
npm run test:e2e
Set-Location ..
```

npm installed 141 packages and found zero vulnerabilities. Biome checked 34 files. Prettier, TypeScript (application and tests), Vite, Compose, Nginx and smoke passed. The served directory contained HTML, favicon, CSS, main JS and a separate lazy import UI chunk. No server import endpoint exists in demo mode.

**5 targeted checks passed, then 17/17 passed in 32 seconds** in the default suite, including a formatter and spreadsheet formula-escaping test. Real Chromium flows use the local Docker stack. Network interception deliberately exercises slow and failed responses, HTTP 422/429, unavailable autocomplete or health, fallback metadata and denied storage. The normal journeys use real API responses. The accessibility check uses axe tags `wcag2a`, `wcag2aa`, `wcag21a` and `wcag21aa` on results, suggestions, pending results, malformed input, shortlist, dialog and table. Playwright emitted a non-fatal terminal color-variable warning.

**Development import** ran separately against an auto-removed SQLite container with no host data mounted. Use free loopback ports 8000 and 14302. The test checks a bad extension, JSON upload, three paste templates and immediate search for the fictional record. **1/1 passed in 4.6 seconds** while the demo suite was also running.

```powershell
docker run --rm -d --name siberianqa-local-dev -p 127.0.0.1:8000:8000 -e DEMO_MODE=false -e DATABASE_URL=sqlite:////app/data/local.db -e SEARCH_ENGINE=database siberianqa-backend
if($LASTEXITCODE){exit 1}
Set-Location frontend
$preview=Start-Process -FilePath 'node' -ArgumentList 'node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','14302','--strictPort' -WindowStyle Hidden -PassThru
try {Start-Sleep -Seconds 3; npm run test:imports; $ec=$LASTEXITCODE} finally { Stop-Process -Id $preview.Id; docker stop siberianqa-local-dev }
Set-Location ..
if ($ec) {throw "Import test failed"}
```

### Optional local Elasticsearch integration

The ordinary suite skips its one live test unless requested. The separate Linux run used the already cached Elasticsearch 8.15.1 image on a dedicated internal Docker network. No production cluster, credential, published ES port or existing index was used. The test runner shared the disposable node's network namespace. The resulting **246 passed, zero skipped, 85.24% line coverage** in 8.86 seconds include the live facet-count check. The temporary test image is separate from the runtime.

```powershell
docker network create --internal siberianqa_es_only
docker run --pull never --rm -d --name siberianqa-es-test --network siberianqa_es_only -e discovery.type=single-node -e xpack.security.enabled=false -e ingest.geoip.downloader.enabled=false -e "ES_JAVA_OPTS=-Xms512m -Xmx512m" elasticsearch:8.15.1
New-Item -ItemType Directory -Force -Path "$w\test-linux" | Out-Null
Copy-Item -LiteralPath backend/requirements.txt -Destination "$w\test-linux\requirements.txt"
@'
FROM python:3.12-alpine3.24@sha256:c5ba3deef00c7758561a0f03c26f44f10589263d40e732b8748e0d1f38f6dd89
WORKDIR /tests
COPY requirements.txt .
RUN pip install --only-binary=:all: --no-cache-dir -r requirements.txt
ENV PYTHONDONTWRITEBYTECODE=1
'@ | docker build -t siberianqa-test-only -f - "$w\test-linux"
# Wait for the isolated node to be healthy before seeding.
docker exec siberianqa-es-test curl -fsS http://127.0.0.1:9200/_cluster/health
docker run --rm --network container:siberianqa-es-test siberianqa-backend python -c "from app.services.search.elastic import ElasticsearchService; from app.synthetic import records; from app.etl.sanitizer import ProfileSanitizer; es=ElasticsearchService(url='http://127.0.0.1:9200',index_name='synthetic_test_profiles'); assert es.create_index_if_not_exists(); print(es.index_profiles(ProfileSanitizer.sanitize_profiles(records()[:-1]))); es.client.indices.refresh(index=es.index_name); assert es.count_profiles()==300"
docker run --rm --network container:siberianqa-es-test -e RUN_ISOLATED_ES=1 -v "${root}/backend/app:/tests/app:ro" -v "${root}/backend/tests:/tests/tests:ro" -v "${root}/backend/pytest.ini:/tests/pytest.ini:ro" siberianqa-test-only python -m pytest -p no:cacheprovider -q --cov=app --cov-fail-under=85
docker stop siberianqa-es-test
docker network rm siberianqa_es_only
```

### Runtime image scans and storage

```powershell
docker pull aquasec/trivy:latest
docker run --rm -v siberianqa_trivy:/root/.cache/ aquasec/trivy:latest image --download-db-only --no-progress
foreach ($service in @("backend","frontend")) {
    docker image save --output "$w\$service.tar" siberianqa-$service
    docker run --rm --network none -v siberianqa_trivy:/root/.cache/ -v "${w}:/artifacts:ro" aquasec/trivy:latest image --skip-db-update --offline-scan --scanners vuln --no-progress --format json --input "/artifacts/$service.tar" > "$w\$service.json"
    (Get-Content "$w\$service.json" -Raw | ConvertFrom-Json).Results.Vulnerabilities | Where-Object {$_} | Group-Object Severity
}
docker image inspect siberianqa-backend siberianqa-frontend --format "{{.Id}} {{.Size}}"
docker stats --no-stream --format "{{.Name}} {{.MemUsage}} {{.CPUPerc}}"
docker run --rm --network none siberianqa-backend python -c "from app.demo import initialize; from app.services.search.strategy import search_manager; from pathlib import Path; db=search_manager.sqlite_service; assert not Path(db.db_path).exists(); initialize(db,Path('synthetic.json')); print('Fresh container', db.count_profiles(), db.is_healthy(),db.read_only); assert db.count_profiles()==300 and db.is_healthy() and db.read_only"
```

Trivy 0.77.0, image digest `sha256:6c905f47039ccead7e05e9c452b9a880e02d5a410d7eb6b70fa71fd9f7f54a36`, vulnerability DB updated 2026-12-28 07:15 UTC. The pinned runtime bases use Alpine 3.24. Early scans flagged 53 high findings in a Debian API build and 9 high in an Nginx build. The first Alpine API build still had 22 high findings. After OS patches the remaining API findings came from pip's vendored setuptools metadata (one high, one medium, one low). Removed pip and ensurepip after dependency verification. Rebuilt, rechecked FTS and scanned final runtime filesystems offline.

| Local image ID | Bytes | Findings |
| --- | ---: | ---: |
| `784c97d8dc3f432149091fa947ca8d8ac2f9c2826851acfe6465e6db8d047866` (API) | 92,890,461 | 0 |
| `3c4f3f10af5afdcde0e628ef9aa88932a73077af504c324a38189193d29199d9` (web) | 69,692,482 | 0 |

These are local image IDs. A filename inspection of all 10 API layers and 12 web layers in the saved archives found no legacy candidate exports, dotenv files, or demo or development database files. Record actual registry manifest digests after any future authorized publication. Scans are point-in-time vulnerability matches for recognized packages, with no assurance about unknown advisories or builder-layer risks.

## Measured performance

Intel Core i7-12700H, 20 logical processors, 31.63 GiB RAM, Windows 11. The API benchmark starts one native Uvicorn process per run against a fresh synthetic SQLite file. The old code is pointed at a closed loopback ES port. Cold time includes index creation through the first successful health response, excluding generator execution. Both revisions use the same generator and their own production frontend builds. The comparison measures the combined application and dependency changes.

After building both frontends, run from the root with free ports 8000 and 14300, the environments above and system Chrome installed. The baseline uses the extracted archive.

```powershell
$env:PLAYWRIGHT_PYTHON = (Get-Command python).Source
$env:GENERATOR = "$root\backend\app\synthetic.py"
Set-Location "$w\base\backend"
& $py -u "$root\scripts\benchmark.py" --browser
Set-Location "$root\backend"
& $t -u ../scripts/benchmark.py --browser
Set-Location $root
```

Three pairs ran in original/final, final/original, original/final order. Each used 20 sequential requests per route and then 20 searches across four threads, all with separate loopback HTTP connections. Each browser sample used a new 1360 × 860 headless Chrome page in a fresh context. External requests were blocked. Five samples per run measured navigation through first visible profile, then the `/` shortcut and typing `python` through updated results. The latter includes debounce. Timing uses a DOM condition, not a standardized Web Vital.

| Metric | Baseline | Final |
| --- | ---: | ---: |
| Cold start in ms | 5,829 | 1,087 |
| Python search median / p95 in ms | 21.92 / 29.10 | 12.47 / 28.93 |
| Autocomplete `py` median / p95 in ms | 25.39 / 28.38 | 22.92 / 27.97 |
| Python facets median / p95 in ms | 14.47 / 29.66 | 20.20 / 29.86 |
| Four concurrent searches median / p95 in ms | 57.02 / 86.78 | 44.22 / 76.50 |
| Worker CPU seconds during 80 requests | 0.703 | 0.625 |
| Request phase wall seconds | 2.902 | 2.701 |
| API RSS after requests in MiB | 76.45 | 66.14 |
| Database in KiB | 1,732 | 1,680 |
| First profile visible in ms | 175 | 158 |
| Typed query to updated results in ms | 448 | 407 |
| Main JS / gzip in kB | 258.79 / 72.67 | 208.68 / 64.64 |
| CSS / gzip in kB | 11.23 / 2.85 | 15.46 / 4.32 |

Timings and memory are medians of the three run summaries. Each p95 is the 19th sorted value of 20, then the median of those three p95s. The separate development import JS chunk is 17.88 kB or 4.66 kB compressed. No initial demo import is needed.

| Run | Cold ms | Search median | Suggest median | Facet median | Concurrent median | CPU s | Wall s | RSS MiB | First / query ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Base 1 | 6354 | 21.92 | 7.57 | 14.47 | 97.63 | 1.031 | 4.620 | 76.49 | 344 / 612 |
| Final 1 | 1616 | 12.47 | 22.92 | 20.20 | 44.22 | 0.688 | 2.701 | 66.43 | 156 / 407 |
| Final 2 | 1078 | 27.35 | 26.37 | 20.30 | 55.97 | 0.625 | 2.924 | 66.01 | 158 / 404 |
| Base 2 | 5792 | 10.07 | 25.39 | 26.69 | 56.44 | 0.703 | 2.787 | 76.45 | 175 / 430 |
| Base 3 | 5829 | 26.91 | 27.24 | 13.79 | 57.02 | 0.547 | 2.902 | 76.34 | 175 / 448 |
| Final 3 | 1087 | 8.47 | 17.38 | 12.78 | 43.42 | 0.547 | 2.657 | 66.14 | 162 / 408 |

The clearest improvements are the absence of startup ES retries and the smaller initial JS transfer. **Standalone facets regressed in median latency** and CSS grew. The UI now takes facets from the search response, eliminating redundant requests. Windows loopback medians varied substantially across runs. Search p95 stayed near 29 ms. These are small, local samples without public TLS, provider networking, network latency or sustained load. They provide no throughput guarantee.

Docker snapshots showed about 46–47 MiB for the API and 3.5–4.3 MiB for Nginx after the browser tests. They are samples, not peaks. Start testing with the validated limits of one CPU and 256 MiB for the API, half a CPU and 64 MiB for the web service. Use the smallest persistent volume with at least 64 MiB of free space for the 1.64 MiB database, temporary index and recovery headroom. Keep backups off-volume. Account separately for the build worker, logs and registry. Monitor memory, throttling, queueing, 429/503 rates and latency before changing tiers.

## Failures found and disposition

- Baseline repeated ES probes and redundant facet requests were reproduced. The database-only strategy now avoids ES construction. The browser test checks exactly one search and zero separate facet requests for a submitted query.
- Initial Vite preview attempts lost port arguments through the Windows npm wrapper or encountered reserved ports. The harness directly invokes Vite with a strict local port. An early CPU measurement captured the Windows launcher. Those numbers were discarded and the harness now samples its child worker.
- A development OpenAPI test caught title and tag drift. Restored the development metadata. Type checking initially reported 45 issues. Fixed types, normalized Python formatting under one root configuration and reran all checks. The production context originally picked up bytecode. The allowlist and container assertions now exclude it.
- Initial axe checks caught label mismatches. Under slower conditions, lowered opacity while refreshing also triggered insufficient contrast. Kept text at full contrast and added a held-response axe test. Drawer motion moved to the dialog to avoid moving content inside its scroll area. Focus, width and motion have regression tests.
- A simulated health outage left results without their synthetic label. The failing test passed after adding `meta.synthetic` to search responses. The developer import affordance still requires explicit API support.
- Running two Playwright processes together originally caused missing trace files at teardown. Each suite now has its own output directory. Both passed concurrently after the fix. A separate inspection script initially targeted card text covered by the stretched profile button. A real pointer click over the name opened the dialog and keyboard focus returned after Escape.
- An internal Docker network intentionally prevented host access to the disposable ES node. The integration runner used the same isolated network namespace as that node. The optional ES test now fails on a missing fixture when explicitly enabled.

## Remaining scope and review

- Only Chromium-family browsers were run. Automated axe checks cover selected states. Screen readers, manual WCAG conformance, real touch devices, Safari and Firefox remain unverified. Backend coverage is line coverage. Uncovered branches remain, especially optional search and parsing paths.
- The full legacy development Compose configuration was validated as configuration. Its existing host data and volumes were never started. Isolated development imports and real ES faceting were tested separately. The demo has no upload route. Never expose the unauthenticated development API.
- Provider prices, TLS, domain routing, private networking, edge logs and actual volume behavior are open items in the [runbook](staging.md). A local restore and restart cannot establish provider rollback. No remote workflow was started. CI YAML was parsed locally and its main checks exercised locally.
- The original tracked datasets still require a separate [privacy review](../data/README.md). Never connect the unreviewed full repository to a provider. The demo must use sanitized build inputs or scanned images.

### Files and suggested PR

| Area | Principal files |
| --- | --- |
| Data and API | `backend/app/synthetic.py`, `demo.py`, `main.py`, `core/`, `api/v1/`, `models/profile.py`, `etl/`, `services/search/`, `backend/tests/` |
| Runtime | `compose.demo.yml`, `docker-compose.yml`, environment examples, Dockerfiles and ignore lists, `frontend/nginx.conf`, Python locks and `frontend/package-lock.json` |
| Product | `frontend/src/App.tsx`, API client, hooks, search, sidebar, results, shared dialogs, styles, formatting and export helpers |
| Verification | `frontend/e2e/`, Playwright and TypeScript configs, `ruff.toml`, `scripts/`, `.github/workflows/ci.yml` |
| Handoff | `README.md`, `data/README.md`, `docs/staging-audit.md`, `docs/staging.md`, `docs/adr/0004-synthetic-demo.md` and this report |

Proposed PR **Prepare a synthetic read-only Talent Explorer staging demo** from `feature/synthetic-staging` into `develop`. Include the acceptance table, performance trade-offs, runbook, privacy restriction and separate deployment approval requirement. The original review covered 79 tracked changes and 24 new files. Both `git diff --check` and a temporary index check including new files passed. Local links and all seven PowerShell blocks were checked for missing files and syntax errors respectively. The staging work was subsequently split into local Conventional Commits. No remote PRs, pushes, merges or deployments were performed.
