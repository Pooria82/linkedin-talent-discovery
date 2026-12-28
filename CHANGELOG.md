# Changelog

All notable changes to **Talent Explorer** are documented in this file.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Standardized GitFlow & GitHub governance: `.github/CODEOWNERS`, PR template, YAML issue forms (bug report, feature request, config), `.github/dependabot.yml` targeting `develop`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, `.editorconfig`, `.gitattributes`, `.gitmessage`, and `docs/git-workflow.md`.
- `.github/workflows/pr-checks.yml` enforcing Conventional Commits, GitFlow branch directions, and blocked/quarantined file guards (`data/`, `.env`, databases, keys).
- `.github/workflows/release.yml` verifying release tags on `main` and publishing GitHub Releases automatically.
- `.github/workflows/security.yml` running scheduled and lockfile-triggered `pip-audit` and `npm audit`.

### Changed
- Modernized `CONTRIBUTING.md` to reflect current Ruff/mypy/Biome/Prettier/Playwright tooling, real repo URL, GitFlow merge policy, and data quarantine rules.
- Enhanced `.github/workflows/ci.yml` with `workflow_dispatch`, concurrency cancellation for PRs, job timeouts, Compose config validation, and `nginx -t`.

## [1.0.1] - 2026-12-29

### Fixed
- Streamed verified database backups over stdin into the unprivileged restore container in `scripts/smoke.py` so Linux CI runners (`UID 10001`) verify restore digests without loosening host directory permissions.

### Documentation
- Recorded Linux CI restore failure analysis, negative checksum transfer verification, and patch checks in `docs/frontend-redesign.md` and `README.md`.

## [1.0.0] - 2026-12-29

### Added
- Client-side History API routing (`/`, `/explore`, `/explore/results`, `/profiles/:id`, `/profile/:id`, `/shortlist`), branded custom 404 page with quick search and presets, missing-profile recovery, and React Error Boundary.
- URL-synchronized shareable search/filter/sort/page/view state, **Share** link copy, **Copy profile link**, toast notifications with undo, keyboard shortcuts help (`?`), drawer keyboard navigation, back-to-top button, and footer with API status.
- Discovery hero banner with live counts and curated presets (`Python + SQL`, `Frontend`, `Product Designers`, `10+ yrs`, `Docker`) plus Salary Range filtering.
- Reduced-motion-safe animations, shimmer skeletons, staggered entrances, ultrawide responsive scaling (`320px`–`3840px`), safe-area insets, and coarse-pointer 44 px touch targets.
- Branded metadata, Open Graph/Twitter preview card, PWA manifest, local icons/fonts, `robots.txt`, `sitemap.xml`, pre-paint `theme-init.js` (zero-FOUC), and Nginx asset caching.
- Staging readiness: deterministic 300-profile synthetic SQLite FTS5 demo (`DEMO_MODE=true`), SHA-256 index verification, read-only Nginx reverse proxy, separate locked Python dependencies, visual regression baselines, and expanded Playwright/axe test suites (264 backend tests, 50 demo E2E checks, 3 import checks, 4 visual tests).

### Fixed
- Bounded memory in `SlidingWindowRateLimiter` by pruning stale keys and capping tracked clients.
- Skipped punctuation-only FTS5 tokens in mixed keyword queries and normalized Unicode handling.
- Removed legacy `data/` mount from development Compose and restricted CI checkouts with `sparse-checkout`.
- Avoided reserved loopback API ports in local dev with `DEV_API_PORT`.

### Performance
- Enabled FastAPI `GZipMiddleware` (500+ bytes) and immutable demo HTTP revalidation (`Cache-Control` / weak `ETag` / `304 Not Modified`), with `no-store` on health and dev responses.

## [0.1.0] - 2026-09-06

### Added
- Initial dual-engine architecture (Elasticsearch 8.x + SQLite FTS5 fallback with Strategy pattern), multi-format ETL pipeline (JSON, CSV, TXT), FastAPI v1 REST endpoints with autocomplete and OpenAPI docs, React/TypeScript frontend with dark/light theming and disjunctive faceting, Docker Compose orchestration, and initial ADRs (`0001`–`0003`).

[Unreleased]: https://github.com/Pooria82/linkedin-talent-discovery/compare/v1.0.1...HEAD
[1.0.1]: https://github.com/Pooria82/linkedin-talent-discovery/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/Pooria82/linkedin-talent-discovery/compare/1c93331...v1.0.0
[0.1.0]: https://github.com/Pooria82/linkedin-talent-discovery/tree/1c93331
