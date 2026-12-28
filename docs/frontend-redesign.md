# Talent Explorer redesign and verification

The review used the local read-only Compose demo on `feature/synthetic-staging`. The [staging review](verification.md) records the earlier backend and infrastructure work. Its performance and test counts are historical. The [runbook](staging.md) still applies. No change to the API, hosted infrastructure or deployment topology was needed for the redesign.

## Product decisions

The starting point was the staged UI at `768b832`. I compared a compact table-first view with a list that keeps role, employer, location, experience, estimated pay and skills together. The list is the default because it keeps the same reading order on phones. Grid and table remain available. The [web interface guidelines](https://raw.githubusercontent.com/vercel-labs/web-interface-guidelines/main/command.md) informed the review of keyboard access, motion and control labels.

| Observation in Chrome | Change | Evidence |
| --- | --- | --- |
| At 390 × 844 the original results were 6,298 px tall. Expanding filters increased that to 7,286 px. | The sheet scrolls independently and keeps the match count and return button visible. The same 20 profiles occupy 4,244 px with filters open or closed. | [Mobile](../frontend/e2e/visual.ts-snapshots/mobile-win32.png) and [filters](../frontend/e2e/visual.ts-snapshots/filters-win32.png) |
| The original toolbar wrapped to several lines. Repeated colored badges competed with the roles. | Keep one prominent search action and give skill buttons, selected criteria and query highlights distinct states. Show the actual engine and server time beside the count. | [List](../frontend/e2e/visual.ts-snapshots/directory-win32.png), [filtered grid](../frontend/e2e/visual.ts-snapshots/filtered-grid-win32.png) and [dark table](../frontend/e2e/visual.ts-snapshots/dark-table-win32.png) |
| Reviewing the next profile required closing and reopening the drawer. Comparing saved profiles required matching free-form text across cards. | Navigate the current page or the saved order at the start of review. Compare three at a time, highlight skills shared by everyone shown and export the entire shortlist. | [Drawer](../frontend/e2e/visual.ts-snapshots/profile-win32.png) and [comparison](../frontend/e2e/visual.ts-snapshots/comparison-win32.png) |
| Import actions could be clipped on phones. | A scrollable form keeps actions reachable. File replacement invalidates the previous selection. A bounded request, parse errors and per-engine counts support recovery. | [Isolated import tests](../frontend/e2e/imports.dev.ts) |

The masthead, typography and color tokens live in [global styles](../frontend/src/index.css) and [workspace styles](../frontend/src/explorer.css). DM Sans is served locally under its bundled license. Demo portraits use synthetic identifiers only. Local imports use initials for ordinary IDs. Native dialogs, form controls and CSS handle motion and focus. No external fonts, avatar service or animation library are required.

Search submits immediately on Enter or Search, otherwise after 240 ms of inactivity. Suggestions are requested separately. Selected skills are conjunctive. Best match uses the existing SQLite full-text ranking for keywords. Without keywords the default SQLite order is profile ID. A saved list stays in memory until reload or tab close. Search history uses tab session storage. The detail panel drops late or mismatched responses and only renders contact links when health explicitly identifies non-demo mode and search data is not synthetic.

## Reproduce the checks

These commands use PowerShell 7 from the repository root, Docker Desktop Linux containers and the temporary Python environments prepared in the [verification record](verification.md). The demo publishes only `127.0.0.1:14301`. The second Compose file was validated without launching it.

```powershell
$root = (Get-Location).Path
$w = Join-Path $env:TEMP 'siberian-checks-1c93331'
$py = "$w\venv\Scripts\python.exe"
$t = "$w\clean\Scripts\python.exe"
docker compose -p siberianqa --env-file .env.demo.example -f compose.demo.yml config -q
docker compose --env-file .env.demo.example -f docker-compose.yml config -q
docker compose -p siberianqa --env-file .env.demo.example -f compose.demo.yml up --build -d --wait --wait-timeout 90
docker compose -p siberianqa --env-file .env.demo.example -f compose.demo.yml exec -T frontend nginx -t
python scripts/smoke.py
Set-Location frontend
npm ci --no-fund
npm audit
npm run lint
npm run format:check
npm run typecheck
npm run build
npx biome lint --diagnostic-level=warn playwright.config.ts playwright.imports.config.ts playwright.visual.config.ts
npx prettier --check package.json tsconfig.tests.json
npm run test:e2e
npm run test:visual
Set-Location $root
```

Install Chromium with `npx playwright install chromium --only-shell` in `frontend` if needed. The functional suite uses real HTTP requests and UI events, with controlled failures, delayed responses and synthetic contact fields for negative cases. The three visual tests compare seven screenshots on Windows Chromium with Playwright 1.66.1, a 40-pixel difference allowance and a fixed 12.34 ms query duration for snapshots only. The visual suite is separate from Linux CI. Normal runs never update the references. For an intentional change, run `npx playwright test --config=playwright.visual.config.ts --update-snapshots=all`, review the images and run `npm run test:visual` without the flag.

For import tests reserve ports 8000 and 14302. Use the disposable container below with no data mount. Only synthetic examples were submitted. The test mocks additional education and contact fields without following external links.

```powershell
docker run --rm -d --name siberianqa-local-dev -p 127.0.0.1:8000:8000 -e DEMO_MODE=false -e DATABASE_URL=sqlite:////app/data/local.db -e SEARCH_ENGINE=database siberianqa-backend
if($LASTEXITCODE){exit 1}
Set-Location frontend
$preview=Start-Process -FilePath 'node' -ArgumentList 'node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','14302','--strictPort' -WindowStyle Hidden -PassThru
try {Start-Sleep -Seconds 3; npm run test:imports; $ec=$LASTEXITCODE} finally { Stop-Process -Id $preview.Id; docker stop siberianqa-local-dev }
Set-Location $root
if ($ec) { throw 'Import tests failed' }
```

```powershell
& $t -m pip check
& $py -m pip_audit --disable-pip --no-deps -r backend/requirements.txt
& $py -m pip_audit --disable-pip --no-deps -r backend/runtime.txt
Set-Location backend
& $t -m compileall -q app
& $t -m ruff check app tests ../scripts
& $t -m ruff format --check app tests ../scripts
& $t -m mypy --explicit-package-bases app
& $t -m pytest -q --cov=app --cov-report=term-missing --cov-fail-under=85
Set-Location $root
```

The isolated Elasticsearch and image audit commands in the [earlier record](verification.md) were also repeated using the cached test image, the isolated internal Docker network and the local Trivy database. No Elasticsearch port was published. The test node and network were removed after the run.

## Final verification on 28 December 2026

| Check | Result |
| --- | --- |
| Desktop and mobile Playwright | 27 passed in 27.7 s. Includes formatter, CSV and page-window tests, real API requests, keyboard, accessibility and responsive journeys. |
| Visual and private import | Three visual tests passed in 2.5 s. Two developer-mode tests passed in 3.5 s. |
| Frontend | Clean install, type checks, formatting and production build passed. Biome checked 41 source and test files and the three Playwright configs. npm audited 143 packages and found zero known vulnerabilities. |
| Windows backend | Dependency consistency, compile, Ruff lint and formatting for 43 files, mypy for 25 sources passed. Pytest passed 245 in 5.66 s with 85.20% coverage. One isolated Elasticsearch test was gated off. |
| Linux backend | All 246 passed in 8.49 s with 85.24% coverage, including the live integration on a local internal network with 300 synthetic profiles. |
| API and storage | Demo and legacy Compose configs valid. Demo rebuild, Nginx syntax, health, UID and volume permissions, log marker check, read-only seed, unchanged hash and timestamp across restart, and backup restore all passed. A separate offline boot indexed 300 profiles. |
| Dependencies and containers | Both pip-audit checks and both offline runtime scans returned zero known findings. Trivy 0.77.0 used the database from 28 December 2026 at 07:15 UTC. Both image archives passed the filename check for dotenv, legacy samples and local databases. |

Local image IDs for this build are `sha256:784c97d8dc3f432149091fa947ca8d8ac2f9c2826851acfe6465e6db8d047866` for the API and `sha256:a9b1d7b23a85a5a8515cd449ccb14647a10d59044b7c0d27d3d7d8d4d31179b7` for Nginx. These identify local images. No images were published.

### Failures and corrections

- Biome reported static event handlers, a redundant group role and CSS specificity problems. Moved key handlers onto buttons, used a native fieldset and simplified selectors.
- Four browser cases exposed a mismatch between the shortlist label and visible count, plus intermediate dark theme contrast of 4.47:1. The count now participates in the button name and transitions only run when motion is enabled.
- Removing the opener while reviewing a saved candidate left focus on the document body. Focus now returns to the underlying close button when the original control is gone. An ambiguous developer test matched both the email and a website. Exact accessible names distinguish them.
- The initial PowerShell npm invocation consumed the snapshot generation flag. The suite correctly failed on missing references. Direct Playwright generation and separate comparison runs succeeded.
- At 320 px a selected sort label needed 115 px but had 82 px. The regression failed before changing the wording and select padding. It now measures all five labels and checks request parameters and the first result. Reproduce with `npx playwright test -g "narrow controls"`.
- After corrections, affected suites and full local regression checks ran again. Node reported that FORCE_COLOR overrides NO_COLOR. pip-audit recommends hashing pinned packages. The current pins do not verify package hashes.

## Measurements

```powershell
1..3 | ForEach-Object { python scripts/browser_benchmark.py 14301 }
$env:PLAYWRIGHT_PYTHON = (Get-Command python).Source
$env:GENERATOR = "$root\backend\app\synthetic.py"
Set-Location backend
& $t -u ../scripts/benchmark.py --browser
Set-Location $root
```

The first comparison used separate runs before and after the redesign. The local Chrome benchmark used five new contexts at 1360 × 860 per run against Nginx. Each cell reports the three run medians in milliseconds. It waits for the first candidate and then for results after typing `python` via the search shortcut.

| Metric | Before redesign | Final |
| --- | --- | --- |
| First profile | 157, 158, 156 | 274, 277, 286 |
| Typed search update | 409, 404, 420 | 349, 350, 354 |

First-load timing varied considerably with host load. To check the difference, I built the earlier frontend from Git and alternated old and new builds on the same Docker networks and synthetic API. In this repeat the first-profile medians were **156, 154, 155 ms** before and **165, 163, 186 ms** after. Typed-search medians were **388, 408, 400 ms** before and **299, 300, 299 ms** after. The median of those three medians changed from 155 to 165 ms for first profile and 400 to 299 ms for the query. The query result includes the shorter debounce. The sample is too small for a production latency claim.

The first comparison attempt attached the private network after starting Nginx. The temporary frontend returned 502 because the service name had failed to resolve. Both networks were attached at launch on retry and readiness was verified before taking samples. The regular Compose stack already uses both networks at launch. Use a fresh temporary directory for the comparison.

```powershell
$baseline = Join-Path $w 'compare-768b832'
New-Item -ItemType Directory -Path $baseline -ErrorAction Stop | Out-Null
git archive --format=tar --output="$baseline\ui.tar" 768b832 frontend
if ($LASTEXITCODE) {throw 'archive failed'}
tar -xf "$baseline\ui.tar" -C $baseline
if ($LASTEXITCODE) {throw 'extract failed'}
docker build -t siberianqa-compare:768b832 "$baseline\frontend" > "$w\compare-build.log" 2>&1
if ($LASTEXITCODE) {Get-Content "$w\compare-build.log" -Tail 16; throw 'build failed'}
docker run --rm -d --name siberianqa-before --network siberianqa_edge --network siberianqa_private --memory 64m --cpus 0.5 --security-opt no-new-privileges:true -p 127.0.0.1:14303:80 siberianqa-compare:768b832
if ($LASTEXITCODE) {throw 'cannot launch comparison'}
try {
    Start-Sleep -Seconds 3
    if ((Invoke-RestMethod 'http://127.0.0.1:14303/api/v1/ready' -ErrorAction Stop).status -ne 'ready') {throw 'not ready'}
    foreach ($port in 14303,14301,14301,14303,14303,14301) {
        Write-Output "Port $port"
        python scripts/browser_benchmark.py $port
        if ($LASTEXITCODE) {throw 'benchmark failed'}
    }
} finally {docker stop siberianqa-before}
```

The main production JS changed from 64.64 to 63.82 kB gzip and CSS from 4.32 to 7.81 kB gzip. Chrome fetched the 35.51 kB Latin font file in this scenario. The separate developer-only import code loads on demand. A Chrome probe after navigation and font readiness summed layout-shift values without recent input for another 350 ms. Results were 0 at 1440 px, 0.011 at 834 px, 0.016 at 390 px and 0.042 at 320 px. This short initial-load probe is not a field metric. A separate width sweep checked 21 viewport sizes from 320 to 1920 px across the three result views.

Native Uvicorn used a fresh synthetic SQLite database and 20 calls per group. Cold startup took 1,607 ms. Median and p95 were 25.23 and 36.02 ms for search, 5.89 and 27.89 ms for autocomplete, 9.50 and 31.12 ms for facets and 72.81 and 124.58 ms for search with four workers issuing requests. The process used 0.641 CPU seconds over 3.84 seconds, with a 66.16 MiB RSS sample and 1,680 KiB SQLite file. The separate Vite preview returned medians of 279 ms to first profile and 364 ms to filtered results. A Docker snapshot with `docker stats --no-stream` showed 46.34 MiB for FastAPI and 4.31 MiB for Nginx. These are small local samples on the machine described in the [original measurements](verification.md). The API benchmark includes HTTP overhead. The UI displays server time for each individual query.

### Scope and limits

The local screenshot set under `output/playwright/redesign/` is ignored by Git. It includes the pre-redesign capture, the final screens, mobile recovery and the private import form. The seven stable references above are tracked. Additional local inspection used `python "$w\inspect-ui.py" after 14301`, `python "$w\layout.py"`, `python "$w\narrow.py"` and, inside the developer preview from `frontend`, `python "$w\dev-capture.py" after`. Copies of those one-off scripts are beside the local screenshots.

Axe checked selected WCAG 2.0 and 2.1 A/AA rules on light and dark results, errors, suggestions, tables, dialogs, loading and mobile import. No violations were reported in those cases. Keyboard automation and emulated viewport widths do not establish full WCAG compliance. No physical devices, assistive technology sessions, Firefox, WebKit, hosted CI or provider infrastructure were tested. The release decision remains limited to local readiness for synthetic staging. Confirm network isolation, storage, HTTPS, costs and rollback in the [runbook](staging.md) before any separately authorized deployment.
