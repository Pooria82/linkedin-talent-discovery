## Summary

<!-- Describe what this PR changes and why. Keep it concise and focused on a single concern. -->

-

## Linked Issue / Task

<!-- e.g., Closes #12, Refs #8, or N/A -->

## GitFlow Target

- [ ] Targets `develop` (from `feature/*`, `fix/*`, `docs/*`, `chore/*`, `refactor/*`, `perf/*`, `test/*`, `ci/*`, `build/*`, `style/*`, or `revert/*`)
- [ ] Targets `main` (release or urgent fix from `develop`, `release/*`, or `hotfix/*`)

## Type of Change

- [ ] `feat` — New user-facing feature or enhancement
- [ ] `fix` — Bug fix
- [ ] `perf` — Performance improvement
- [ ] `refactor` — Code restructuring without behavior change
- [ ] `style` — Visual/CSS or formatting change
- [ ] `test` — Test additions or updates
- [ ] `docs` — Documentation or ADR updates
- [ ] `ci` / `chore` / `build` — Tooling, dependencies, or workflow updates
- [ ] Breaking change (details noted below)

## Verification

Check only the gates that apply to your changes and list anything skipped with a reason.

### Backend (`cd backend`)
- [ ] `python -m compileall -q app`
- [ ] `python -m pip check`
- [ ] `python -m ruff check app tests ../scripts`
- [ ] `python -m ruff format --check app tests ../scripts`
- [ ] `python -m mypy --explicit-package-bases app`
- [ ] `python -m pytest -q --cov=app --cov-fail-under=85`

### Frontend (`cd frontend`)
- [ ] `npm run lint`
- [ ] `npm run format:check`
- [ ] `npm run typecheck`
- [ ] `npm run build`
- [ ] `npm run test:e2e` (against `compose.demo.yml`)
- [ ] `npm run test:visual` (if UI/CSS changed; snapshots updated intentionally only)
- [ ] `npm run test:imports` (if import/dev mode changed)

### Containers & Demo Smoke (repo root)
- [ ] `docker compose -p siberianqa --env-file .env.demo.example -f compose.demo.yml config -q`
- [ ] `docker compose --env-file .env.demo.example -f docker-compose.yml config -q`
- [ ] `docker compose -p siberianqa --env-file .env.demo.example -f compose.demo.yml exec -T frontend nginx -t`
- [ ] `python scripts/smoke.py`

## Privacy, Security & Data Quarantine

- [ ] No files added or modified under `data/` (except `data/README.md`) — see `data/README.md`
- [ ] No `.env` files, secrets, tokens, local `*.db` / `*.sqlite*` files, or Playwright artifacts committed
- [ ] Default `DEMO_MODE=true` invariants preserved (read-only SQLite FTS5, no public writes/diagnostics/contacts)
- [ ] Synthetic data only in tests, examples, and screenshots
- [ ] Relevant documentation / ADRs updated (`docs/adr/`, `README.md`, `CHANGELOG.md`) if behavior or contracts changed

## Screenshots / Notes

<!-- Attach before/after screenshots (light/dark, mobile/desktop) for UI changes, or extra context for reviewers. -->
