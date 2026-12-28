# Talent Explorer

An independent React and FastAPI demonstration of candidate search. The default application serves 300 fictional profiles from SQLite FTS5. It has no affiliation with LinkedIn. No account, external search service, or personal dataset is required.

[Staging runbook](docs/staging.md) · [Redesign and final checks](docs/frontend-redesign.md) · [Staging verification](docs/verification.md) · [Pre-change audit](docs/staging-audit.md) · [Contributing](CONTRIBUTING.md)

## Run the read-only demo

Use Docker with Compose v2 from the repository root. Reserve the project name `siberianqa` for this local demo. Start with a new volume and no shell overrides for `API_UPSTREAM`, `DEMO_PORT` or `PUBLIC_ORIGIN`.

```sh
docker compose -p siberianqa --env-file .env.demo.example -f compose.demo.yml up --build -d --wait --wait-timeout 90
```

Open [Talent Explorer](http://127.0.0.1:14301). Only this loopback address is published. The first boot builds a verified index, subsequent starts open it read-only. Stop the containers and keep the volume with

```sh
docker compose -p siberianqa --env-file .env.demo.example -f compose.demo.yml down
```

The legacy files under `data/` have unverified provenance. Keep them out of builds, deployments, tests and screenshots. See [data handling](data/README.md).

## Try a search

1. Press `/` to focus search. Type `py` and select Python with the arrow keys and Enter. Results update as you type. Escape dismisses suggestions.
2. Select Python and SQL in Skills to require both. Pick a company or country. Remove individual chips or clear filters while keeping the query.
3. Choose list, grid or table view and sort by experience. Select a skill on a result to filter the whole directory. On phones, open Filters to see the current match count as you refine the search.
4. Open a profile and use Previous or Next to review this page. Escape closes the drawer. Save candidates across searches and pages.
5. Open Shortlist to compare up to three profiles at a time and see their shared skills. Export the full shortlist as CSV or JSON. The results toolbar exports only the current page. Refresh clears the shortlist. Up to eight recent submitted searches stay in the tab's session storage and can be cleared.

Times in the results are measured by the search engine. They exclude debounce, network and rendering. Treat all names, pay ranges, locations, coordinates and career histories as illustrative.

## Discovery and sharing

Open [the directory](http://127.0.0.1:14301/), [a profile](http://127.0.0.1:14301/profiles/demo-001) or [the shortlist](http://127.0.0.1:14301/shortlist). The workspace also accepts `/explore` and `/explore/results`. The client shows a recovery screen with search and shortcuts on unknown paths. A missing candidate has its own recovery action.

- Pick Python + SQL for 72 matches, Frontend or Product Designers for 25 each, 10+ years for 138, or Docker for 49. The banner counts profiles, roles and countries in the synthetic index.
- Under **Salary range**, choose a minimum or apply a custom minimum and maximum. The **whole** estimated USD band must fit. [A $70,000–$95,000 range](http://127.0.0.1:14301/?salaryMin=70000&salaryMax=95000) matches 40 profiles.
- **Share** copies a search with its filters, sort, page, page size and layout. **Copy profile link** copies just the candidate route. Back and Forward restore earlier searches and dialogs. Search terms appear in the address bar and browser history. Use fictional terms only. Saved candidates stay in browser memory and disappear on reload, including on the shortlist route. You can undo removal before the notification closes.
- Press `?` for help, `/` to focus search, `T` for the theme, and Escape to dismiss dialogs or suggestions. In the profile drawer, use Left and Right for adjacent results and `S` to toggle a bookmark. Theme preference stays in local storage.

The web build includes a manifest, local icons and fonts, a social preview, sitemap, robots rules and a same-origin theme initializer. Set the build argument `PUBLIC_ORIGIN` to the approved HTTPS origin without a trailing slash before building for a host. The default is the loopback demo. Search still requires the API.

## Architecture and API

```text
Browser -> Nginx (static React build and /api proxy) -> FastAPI -> SQLite FTS5
                                                         |
                                              verified synthetic seed
```

SQLite uses parameterized filters and ranked full-text queries. The search response includes contextual facets, so the UI can render filters without a second request. Selected skills are conjunctive. Other filter groups allow a single value each in the UI. SQLite geographic filtering uses an approximate bounding box. Elasticsearch-specific analyzers and fuzzy matching belong to the optional development stack.

Examples below use the demo's same-origin prefix `/api/v1`.

| GET path | Behavior |
| --- | --- |
| [`/search?q=python`](http://127.0.0.1:14301/api/v1/search?q=python) | Results, pagination, engine metadata and facets. Set `includeFacets=false` to omit aggregations. |
| [`/search?skills=Python,SQL&sortBy=experience&sortOrder=desc&limit=10`](http://127.0.0.1:14301/api/v1/search?skills=Python,SQL&sortBy=experience&sortOrder=desc&limit=10) | Combine skills, sort and limit. Pages start at 1. |
| [`/search/autocomplete?prefix=py`](http://127.0.0.1:14301/api/v1/search/autocomplete?prefix=py) | Up to 50 suggestions, default 10. |
| [`/facets?country=Lunavia`](http://127.0.0.1:14301/api/v1/facets?country=Lunavia) | Contextual bucket counts for API consumers. |
| [`/profiles/demo-001`](http://127.0.0.1:14301/api/v1/profiles/demo-001) | Profile details with private contact fields cleared. |
| `/live`, `/ready`, `/health` | Process, serving-index readiness and public capabilities respectively. |

Public search accepts up to 250 characters and 24 terms, 20 skills, pages 1–10,000 and page sizes 1–100. Other parameters include `jobTitle`, `company`, `industry`, `country`, `locality`, `minExperience`, `maxExperience`, `salaryMin`, `salaryMax`, `experienceTier` and a paired `lat` / `lon` with optional `radiusKm`. Invalid ranges return 422. Demo engine overrides always resolve to SQLite.

## Local development

Use Python 3.12 with FTS5 and a current Node 22 or 24 installation. Activate a fresh virtual environment. Check for local overrides in `backend/.env` before running. The defaults below need no credentials.

```sh
cd backend
python -m pip install -r requirements.txt
python app/synthetic.py synthetic.json
python -m uvicorn app.main:app --no-access-log --no-proxy-headers
```

In a second terminal from the root, run

```sh
cd frontend
npm ci
npm run dev
```

Open [the Vite app](http://127.0.0.1:3000). It proxies `/api` to `127.0.0.1:8000`. If Windows reserves port 8000, run Uvicorn with `--port 14304` and set `DEV_API_PORT=14304` in the Vite shell. Use the [current test commands](docs/frontend-redesign.md) for builds, formatting, coverage, browser checks and isolated import testing.

### Private import and Elasticsearch development

Only on an isolated local instance, set `DEMO_MODE=false` and a **different** `DATABASE_URL` such as `sqlite:///./data/local.db` before starting FastAPI. Use synthetic fixtures only. This explicitly enables unauthenticated `POST /api/v1/ingest`, Swagger at `/api/v1/docs`, ReDoc and `/api/v1/metrics`. Upload a `file` as multipart form data in JSON, JSONL, CSV or TXT. The handler caps file content at 15 MiB and parsed records at 1,000. The local UI includes file and text templates. Keep this instance on loopback.

The separate `docker-compose.yml` preserves local dual-engine development with a private test Elasticsearch node and SQLite fallback. It binds ports to loopback, disables Elasticsearch security and uses a separate development database volume. Existing host databases stay untouched. Start with fresh named volumes and only synthetic fixtures. Never use that stack for staging. The demo has its own Compose file and its own volume.

## Release checks

The [v1.0.1 verification record](docs/frontend-redesign.md) covers the 264-test backend suite with isolated Elasticsearch, 50 demo checks, three private import checks and four visual tests with nine references. It includes local measurements and known limits. Follow the [deployment checklist](docs/staging.md) before connecting any hosting service.

## Decisions and licensing

- [Dual search engine strategy](docs/adr/0001-dual-search-engine-architecture.md)
- [Multi-format ingestion](docs/adr/0002-multi-format-ingestion-pipeline.md)
- [Disjunctive facets](docs/adr/0003-disjunctive-faceting-strategy.md)
- [Read-only synthetic demonstration](docs/adr/0004-synthetic-demo.md)

Follow [CONTRIBUTING.md](CONTRIBUTING.md) and the [Git & GitHub workflow guide](docs/git-workflow.md) for GitFlow, conventional commits and review. See [CHANGELOG.md](CHANGELOG.md) for release notes and [SECURITY.md](SECURITY.md) for vulnerability reporting. Released under the [MIT License](LICENSE).
