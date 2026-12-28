# Talent Explorer v1.0.1 design and verification

This release builds on the 15 staging commits through `a12ce17`. Earlier results in the [staging review](verification.md) describe the previous implementation. The [runbook](staging.md) covers configuration and deployment prerequisites.

## Release behavior

| Surface | Contract |
| --- | --- |
| [Routes](../frontend/src/routes.ts) and [history](../frontend/src/hooks/useWorkspace.ts) | `/`, `/explore` and `/explore/results` open discovery. `/profiles/:id` and `/profile/:id` open a drawer, including direct loads. `/shortlist` compares the current tab’s saved entries. Back and Forward restore layers. Previous and Next replace the current profile entry. |
| Search URLs | `q`, comma-separated `skills`, `jobTitle`, `company`, `industry`, `country`, `minExperience`, `maxExperience`, `salaryMin`, `salaryMax`, `sortBy`, `page`, `limit` and `view` are allowlisted. Example values are `sortBy=experience_desc` and `view=grid`. Invalid numeric, enum and inverted ranges are discarded on load. Defaults are omitted. Share copies criteria. Copy profile link omits criteria. |
| Discovery | The [banner](../frontend/src/components/layout/Discovery.tsx) shows 300 profiles, 12 roles and 4 countries based on the unfiltered response. Shortcuts apply both Python and SQL, the frontend or product design role, at least ten years’ experience or Docker. The [salary facet](../frontend/src/components/sidebar/SalaryRange.tsx) checks the full estimated range in USD. Empty searches offer four recovery terms. |
| Recovery | [Unknown paths](../frontend/src/components/common/NotFoundPage.tsx) use a route title, `noindex` and a text-only rendering of the attempted path. Visitors can search, go back or pick a preset. [Desktop](../frontend/e2e/visual.ts-snapshots/not-found-win32.png) and [phone](../frontend/e2e/visual.ts-snapshots/not-found-mobile-win32.png) show the two themes. A missing profile offers a directory action. Network failure supports retry. [Render failures](../frontend/src/components/common/ErrorBoundary.tsx) offer reload or home. |
| Interaction | `/` focuses search. `?` opens keyboard help, `T` toggles theme, Escape closes suggestions or a dialog, arrows step through profiles and `S` toggles a bookmark in the drawer. The [footer](../frontend/src/components/layout/Footer.tsx) includes API status, shortcuts, dataset information and license links. Back to top appears past 450 px. [Notifications](../frontend/src/components/common/Toast.tsx) announce saves, undo, exports, filters and link copying. Focus or hover pauses dismissal. |
| Storage | Use synthetic queries only. URLs can be shared, bookmarked or retained by browser history. The recent-search menu keeps up to eight submitted terms in session storage. The shortlist stays in memory and expires on reload. Only the theme choice uses local storage. |
| Presentation | The responsive grid expands to four columns. Touch devices get 44 px controls. Insets account for phone cutouts. Result entrances stagger over the first eight items. Shimmer and progress indicators leave readable text opaque. Transforms and decorative opacity handle motion except for the requested accordion grid tracks and visibility switch. Reduced motion disables animations and smooth scrolling. |
| Distribution | [HTML](../frontend/index.html), the [manifest](../frontend/public/manifest.webmanifest), icons, [social card](../frontend/public/og-image.png), robots, sitemap and the pre-paint theme script ship locally. The manifest supplies install metadata. No service worker intercepts searches. See [the runbook](staging.md) for `PUBLIC_ORIGIN`, cache lifetimes, CSP and the non-root web port. |
| API | [Middleware](../backend/app/core/middleware.py) revalidates successful immutable reads after rate limiting and validation. Conditional 304 responses save response bytes. They still execute the handler. Health and development responses use `no-store`. [FastAPI](../backend/app/main.py) compresses eligible bodies from 500 bytes. [Rate limiting](../backend/app/core/security.py) prunes stale entries and caps tracked keys at 4,096. [SQLite](../backend/app/services/search/sqlite.py) quotes FTS terms, normalizes Unicode and skips punctuation-only tokens. |

## Product decisions

The initial redesign started at `768b832`. I compared a compact table-first view with a list that keeps role, employer, location, experience, estimated pay and skills together. The list is the default because it keeps the same reading order on phones. Grid and table remain available. The [web interface guidelines](https://raw.githubusercontent.com/vercel-labs/web-interface-guidelines/main/command.md) informed the review of keyboard access, motion and control labels.

| Observation in Chrome | Change | Evidence |
| --- | --- | --- |
| At 390 × 844 the original results were 6,298 px tall. Expanding filters increased that to 7,286 px. | The sheet scrolls independently and keeps the match count and return button visible. The release also checks touch targets and landscape layouts. | [Mobile](../frontend/e2e/visual.ts-snapshots/mobile-win32.png) and [filters](../frontend/e2e/visual.ts-snapshots/filters-win32.png) |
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
npx biome lint --diagnostic-level=warn playwright.config.ts playwright.imports.config.ts playwright.visual.config.ts vite.config.ts
npx prettier --check package.json tsconfig.tests.json
npm run test:e2e
npm run test:visual
Set-Location $root
```

Install Chromium with `npx playwright install chromium --only-shell` in `frontend` if needed. The functional suite uses real HTTP requests and UI events, with controlled failures, delayed responses and synthetic contact fields for negative cases. The four visual tests compare nine screenshots on Windows Chromium with Playwright 1.66.1, a 40-pixel difference allowance and a fixed 12.34 ms query duration for snapshots only. The visual suite is separate from Linux CI. Normal runs never update the references. For an intentional change, run `npx playwright test --config=playwright.visual.config.ts --update-snapshots=all`, review the images and run `npm run test:visual` without the flag.

For import tests reserve ports 14304 and 14302. Use the disposable container below with no data mount. Only synthetic examples were submitted. The test mocks additional education and contact fields without following external links.

```powershell
$env:DEV_API_PORT = '14304'
docker run --rm -d --name siberianqa-local-dev -p 127.0.0.1:14304:8000 -e DEMO_MODE=false -e DATABASE_URL=sqlite:////app/data/local.db -e SEARCH_ENGINE=database siberianqa-backend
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

The isolated Elasticsearch and image audit commands in the [earlier record](verification.md) were also repeated using the cached test image, the isolated internal Docker network and the local Trivy database. No Elasticsearch port was published. The test node and network were removed after the run. After saving and scanning the images, verify the resulting reports and all layers from the repository root.

```powershell
@'
from pathlib import Path
import re, json, os, tarfile
tmp=Path(os.environ["TEMP"])/"siberian-checks-1c93331"
for service in ["frontend","backend"]:
    with (tmp/(service+".json")).open(encoding="utf-8-sig") as file:
        report=json.load(file)
    assert not [issue for r in report["Results"] for issue in r.get("Vulnerabilities",[])]
    with tarfile.open(tmp/(service+".tar")) as img:
        layers=json.load(img.extractfile("manifest.json"))[0]["Layers"]
        for layer in layers:
            with tarfile.open(fileobj=img.extractfile(layer),mode="r|*") as data:
                for f in data:
                    assert not re.search(r'(^|/)(\.env($|\.)|candidates_|sample_candidates\.|(demo|linkedin)\.db($|-))',f.name),f.name
        print(service,len(layers),'layers without legacy filenames, dotenv or local database')
'@ | python -
if ($LASTEXITCODE) {exit 1}
docker compose -p siberianqa --env-file .env.demo.example -f compose.demo.yml exec -T frontend id
docker compose -p siberianqa --env-file .env.demo.example -f compose.demo.yml exec -T backend id
docker run --rm --network none siberianqa-backend python -c "from app.demo import initialize; from app.services.search.strategy import search_manager; from pathlib import Path; db=search_manager.sqlite_service; assert not Path(db.db_path).exists(); initialize(db,Path('synthetic.json')); print('Fresh container', db.count_profiles(), db.is_healthy(),db.read_only); assert db.count_profiles()==300 and db.is_healthy() and db.read_only"
docker stats --no-stream --format "{{.Name}} {{.MemUsage}}" siberianqa-backend-1 siberianqa-frontend-1
```

## Release verification on 29 December 2026

| Local gate | Observed result |
| --- | --- |
| Windows Python 3.12 | pip check, compilation, Ruff lint and format (43 files) and mypy (25 source files) passed. 263 passed and one live Elasticsearch case skipped, 85.42% coverage against an 85% threshold. |
| Linux backend | All 264 passed, 85.46% coverage. An isolated Elasticsearch 8.15.1 node indexed 300 synthetic profiles. The node had no published port and was removed along with the test network. |
| Web | npm ci, Biome, Prettier, TypeScript and the Vite production build passed. Main JS 216.09 kB (70.11 kB gzip), CSS 45.07 kB (10.58 kB gzip). The import module remains lazy. |
| Playwright | 50 demo checks passed. The isolated development suite passed all three tests including real multipart ingestion and UI switching with a mocked Elasticsearch health signal. Four visual tests matched all nine reviewed references in a separate run without updates. |
| Accessibility and layout | No axe violations for tested WCAG 2.0 and 2.1 A/AA tags. Coverage includes light and dark results, menus, dialogs, salary controls, recovery, missing candidates and the branded 404. The viewport matrix covers 320×568, 375×667, 390×844, 430×932, 640×360, 768×1024, 834×1194, 1024×768, 1280×800, 1440×900, 1920×1080, 2560×1440 and 3840×2160. Also checked coarse-pointer control sizes, selected sort text, arrow containment and drawer width. |
| Operations | Both Compose configurations validated. The demo build, Nginx syntax, health checks, log privacy, read-only index, unchanged restart hash and timestamp, backup restore and isolated fresh boot passed. Nginx UID 101 and API UID 10001. A Docker sample showed 5.36 MiB and 46.66 MiB respectively. |
| Audit | npm audit found zero vulnerabilities. pip-audit found no known issues for either pinned requirements file. It warns that `--no-deps` benefits from fully hashed pins. Trivy 0.77.0 reported zero known vulnerabilities for both runtime images with database updated 2026-12-28 07:15 UTC. The layer inspection rejected legacy export names, environment files and local databases. |

Local image IDs from the release run

- API (10 layers) `sha256:4ddd95c05812cd17db39d5e00a0606709e0a061bbfc1c08462c0a301f9629684`
- Web (12 layers) `sha256:b898b6cb42aae09a687bed9ddd4529ddd060052d1ffd9b1cde88f399a5a936cb`

### Portable backup check in v1.0.1

The first remote [main](https://github.com/Pooria82/linkedin-talent-discovery/actions/runs/52392297738) and [develop](https://github.com/Pooria82/linkedin-talent-discovery/actions/runs/52392297956) runs passed backend validation but stopped in the smoke test before the browser step. On the Linux runners, UID 10001 could not traverse the private host temporary directory mounted at `/backup`. Docker Desktop had allowed that access locally.

The [smoke script](../scripts/smoke.py) now streams the verified copy into a fresh unprivileged container with networking disabled. It compares the digest after transfer and checks the restored read-only database and query results. No permissions are loosened and no host directory is mounted. The application and images are unchanged. The local `python scripts/smoke.py` rehearsal passed. The following negative check also confirmed a truncated copy fails.

```powershell
@'
import ast, pathlib, subprocess
source = ast.parse(pathlib.Path("scripts/smoke.py").read_text())
restore = next(n.value for n in ast.walk(source) if isinstance(n,ast.Constant) and isinstance(n.value,str) and 'sys.stdin.buffer' in n.value)
p=subprocess.run(["docker","run","--rm","--network","none","-i","siberianqa-backend","python","-c",restore,"0"*64],input=b"synthetic truncated copy",capture_output=True)
assert p.returncode==1 and b"AssertionError" in p.stderr and b"Restore validated" not in p.stdout
print("Corrupt restore rejected by checksum")
'@ | python -
if ($LASTEXITCODE){throw 'negative restore check'}
```

An additional Chrome check with JavaScript disabled at 320 px confirmed that the fallback is visible. The generic Playwright text locator skipped the noscript element. Checking `page.locator("noscript p").is_visible()`, the rendered text and a screenshot confirmed the expected content.

### Issues found and resolved

- The initial non-root Nginx startup failed while writing the PID. Moving the PID to `/tmp` and preparing writable runtime directories restored startup.
- New FTS test records needed the required location field. Validation now runs before the live SQLite assertions. The tests cover C++, Node.js, punctuation mixed with terms, operators, quotes and Unicode.
- Biome rejected a redundant search role and interaction handlers on a static notification. Native search and fieldset elements fixed the semantics. TypeScript also caught a loading setter typo.
- Axe caught a visible profile copy label that did not match the accessible name. Both now say “Copy profile link”. The first share test assumed a keyword ranking. It now uses a deterministic skill facet and a synthetic clipboard.
- In touch emulation a minimum width rule detached the sort chevron from its field. The select now fills its label. An explicit bounding-box test guards this even when the page itself has no horizontal overflow.
- Windows reserved ports 7979–8078. The first local import container could not bind port 8000. Using `DEV_API_PORT=14304` resolved this without changing system port reservations, public bindings or the API container port.

### Performance and limits

```powershell
1..3 | ForEach-Object { python scripts/browser_benchmark.py 14301 }
$env:DEV_API_PORT = '14304'
$env:PLAYWRIGHT_PYTHON = (Get-Command python).Source
$env:GENERATOR = "$root\backend\app\synthetic.py"
Set-Location backend
& $t -u ../scripts/benchmark.py --browser
Set-Location $root
```

Each Chrome run used five fresh contexts at 1360×860 and system Chrome via Playwright. Against Nginx the three medians were 377, 365 and 369 ms to the first visible profile, then 393, 407 and 405 ms from typing Python to updated results including debounce. The previous staging medians were 274, 277 and 286 ms and 349, 350 and 354 ms. The current sample is slower. These separate runs do not isolate host load, rendering or network overhead. The UI shows individual server query time. No frame-rate or hosted latency guarantee follows from these measurements.

The fresh native Uvicorn process started in 2,164 ms. Across 20 calls per group, median and p95 in milliseconds were 14.20 and 35.71 for search, 6.67 and 27.93 for autocomplete, 10.86 and 30.70 for facets and 65.49 and 126.53 for search with four concurrent workers. CPU time was 0.828 s over 3.867 s, RSS 65.31 MiB and the SQLite file 1,680 KiB. Vite preview medians were 366 and 395 ms.

### Paired staging comparison

To distinguish host variability from release overhead, the next run alternated staging and release builds against the same live synthetic API, with identical CPU and memory limits. The previous frontend was built from its allowlisted files only. Each run used five fresh browser contexts.

| Frontend | First visible profile, three medians (ms) | Search update, three medians (ms) |
| --- | --- | --- |
| Staging at `a12ce17` | 205, 184, 179 | 311, 304, 312 |
| Release | 229, 230, 232 | 315, 322, 321 |

The median of run medians increased by 46 ms to first profile and 10 ms to updated results. The smaller paired gap shows why the earlier separate samples alone are insufficient. This comparison includes the web server and the new UI together.

```powershell
$ErrorActionPreference='Stop'
$before=Join-Path $w 'compare-a12ce17'
New-Item -ItemType Directory -Path $before -Force | Out-Null
git archive --format=tar --output="$w\web-only.tar" a12ce17 -- frontend/.dockerignore frontend/Dockerfile frontend/nginx.conf frontend/package.json frontend/package-lock.json frontend/public frontend/index.html frontend/src frontend/tsconfig.json frontend/vite.config.ts
if ($LASTEXITCODE){throw 'archive failed'}
tar -xf "$w\web-only.tar" -C $before
if ($LASTEXITCODE){throw 'archive read failed'}
docker build -t siberianqa-compare:a12ce17 "$before\frontend" > "$w\compare-build.log" 2>&1
if($LASTEXITCODE){Get-Content "$w\compare-build.log" -Tail 8;throw 'build failed'}
docker run --rm -d --name siberianqa-before --network siberianqa_edge --network siberianqa_private --memory 64m --cpus 0.5 --security-opt no-new-privileges:true -p 127.0.0.1:14303:80 siberianqa-compare:a12ce17
if($LASTEXITCODE){throw 'startup failed'}
try {
 Start-Sleep -Seconds 2
 foreach($port in 14303,14301,14301,14303,14303,14301){
 Write-Output $port
 python scripts/browser_benchmark.py $port
 if($LASTEXITCODE){throw 'benchmark failed'}
 }
} finally {docker stop siberianqa-before}
```

A headless Chrome scroll sample measured 120 animation-frame intervals with normal motion. Median 6.1 ms, p95 6.3 ms, three intervals over 33 ms and 1,018.3 ms overall. These are callback times in a simulated environment. A physical display may have different refresh and presentation timing.

```python
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    chrome=pw.chromium.launch(channel='chrome')
    p=chrome.new_page(viewport={'width':1360,'height':850},reduced_motion='no-preference')
    p.route('**/*',lambda r:r.continue_() if r.request.url.startswith('http://127.0.0.1:14301/') else r.abort())
    p.goto('http://127.0.0.1:14301/')
    p.get_by_role('button',name='View profile Aven Valewisp').wait_for()
    p.evaluate('document.fonts.ready')
    print(p.evaluate("""async () => {
    const raf=()=>new Promise(requestAnimationFrame)
    const stamps=[]
    for(let i=0;i<121;i++){
      stamps.push(await raf())
      window.scrollTo(0,i<=60?i*25:(120-i)*25)
    }
    const deltas=stamps.slice(1).map((t,i)=>t-stamps[i]).sort((a,b)=>a-b)
    return {median:deltas[59],p95:deltas[113],total:stamps[120]-stamps[0],over33:deltas.filter(t=>t>33).length}
    }"""))
    chrome.close()
```

Local screenshots and traces are excluded from Git except for the nine visual references. Browser automation covers Chromium on Windows and selected states with synthetic data. The checks do not certify WCAG conformance or cover screen readers, physical devices, Firefox, WebKit or production hosting. No deployment, DNS change or credit use was part of these checks. Follow the [runbook](staging.md) before any separately authorized deployment.
