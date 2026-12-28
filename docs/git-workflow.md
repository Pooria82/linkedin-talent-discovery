# Git & GitHub Workflow Guide

Quick operational reference for everyone collaborating on **Talent Explorer**. For coding standards and test commands, see [CONTRIBUTING.md](../CONTRIBUTING.md).

## Branch Model (GitFlow)

```mermaid
gitGraph
    commit id: "1c93331 baseline"
    branch develop
    checkout develop
    branch feature/synthetic-staging
    checkout feature/synthetic-staging
    commit id: "staging demo"
    checkout develop
    merge feature/synthetic-staging id: "merge: staging"
    branch feature/production-readiness
    checkout feature/production-readiness
    commit id: "v1.0.0 work"
    checkout develop
    merge feature/production-readiness id: "merge: prod ready"
    checkout main
    merge develop id: "release v1.0.0" tag: "v1.0.0"
    checkout develop
    branch fix/portable-restore
    checkout fix/portable-restore
    commit id: "fix(ci): smoke"
    checkout develop
    merge fix/portable-restore id: "merge: restore fix"
    checkout main
    merge develop id: "release v1.0.1" tag: "v1.0.1"
```

| Branch | Cut from | Merges into | Purpose |
| --- | --- | --- | --- |
| `main` | — | — | Stable, production-ready releases (`vX.Y.Z` tags only) |
| `develop` | `main` | `main` | Integration branch for next release |
| `feature/<slug>` | `develop` | `develop` | New user-facing or internal features |
| `fix/<slug>` | `develop` | `develop` | Non-urgent bug fixes |
| `docs/<slug>`, `chore/<slug>`, `ci/<slug>`, `refactor/<slug>`, `perf/<slug>`, `test/<slug>` | `develop` | `develop` | Targeted maintenance, docs, CI, refactors, perf, tests |
| `release/vX.Y.Z` | `develop` | `main` & `develop` | Optional release stabilization |
| `hotfix/<slug>` | `main` | `main` & `develop` | Urgent production fixes |
| `dependabot/*` | `develop` | `develop` | Automated weekly dependency PRs |

## Recommended One-Time Local Setup

```sh
git config commit.template .gitmessage
git config fetch.prune true
git config pull.ff only
```

## Day-to-Day Feature Workflow

```sh
# 1. Start from an up-to-date develop branch
git checkout develop
git pull --ff-only origin develop

# 2. Cut a focused topic branch
git checkout -b feature/my-change

# 3. Make small, atomic Conventional Commits
git add <files>
git commit -m "feat(web): add keyboard jump to search"

# 4. Push and open a PR into develop
git push -u origin feature/my-change
gh pr create --base develop --fill
```

Before opening or merging your PR:
- Keep your branch up to date with `develop` (`git fetch origin && git rebase origin/develop` before review, or merge `origin/develop` cleanly if already under review — never force-push shared branches).
- Ensure all three required checks pass:
  - `Backend Test & Validation` (`CI Quality Gate`)
  - `Frontend Typecheck & Build` (`CI Quality Gate`)
  - `PR Hygiene & GitFlow` (`PR Governance`)
- Address review feedback, resolve conversations, obtain 1 approval, and merge with **Create a merge commit** (automatic branch deletion removes the remote topic branch).
- Clean up your local branch afterward:
  ```sh
  git checkout develop
  git pull --ff-only origin develop
  git branch -d feature/my-change
  git remote prune origin
  ```

## Release Workflow (`develop` → `main`)

1. Update `CHANGELOG.md` (and docs if needed) via a PR into `develop`.
2. Open a release PR from `develop` into `main` titled `merge: release Talent Explorer vX.Y.Z`.
3. Once CI passes and the PR is approved and merged via **Create a merge commit**, tag `main`:
   ```sh
   git checkout main
   git pull --ff-only origin main
   git tag -a vX.Y.Z -m "Release vX.Y.Z: <short summary>"
   git push origin vX.Y.Z
   ```
4. Pushing the `vX.Y.Z` tag automatically triggers `.github/workflows/release.yml`, which verifies the tag is reachable from `main` and publishes the GitHub Release with generated notes.

## Hotfix Workflow (`main` → `main` & `develop`)

1. Cut `hotfix/<slug>` from `main`:
   ```sh
   git checkout main
   git pull --ff-only origin main
   git checkout -b hotfix/critical-issue
   ```
2. Commit the fix, run all relevant checks, push, and open a PR into `main`.
3. After approval and merge into `main`, create and push a patch tag (`vX.Y.Z+1`).
4. Open a follow-up PR (or back-merge) from `main` into `develop` so both branches stay aligned.

## Automated GitHub Workflows

| Workflow file | Trigger | Purpose |
| --- | --- | --- |
| `.github/workflows/ci.yml` | Push & PR to `main`/`develop`, manual | Backend lint/type/coverage (>=85%), Frontend lint/format/type/build, Compose validation, Nginx check, `smoke.py`, Playwright E2E + axe |
| `.github/workflows/pr-checks.yml` | PRs to `main`/`develop` | Enforces Conventional Commits (title + commits), GitFlow branch rules, and blocked-file quarantine (`data/`, `.env`, `*.db`, keys) |
| `.github/workflows/release.yml` | Push tags `vX.Y.Z`, manual | Verifies tag is on `main` and creates GitHub Release with generated notes |
| `.github/workflows/security.yml` | Weekly Monday 06:00 UTC, lockfile pushes, manual | Runs `pip-audit` and `npm audit --audit-level=high` without checking out `data/` |

> **Quarantine invariant**: Every workflow uses `sparse-checkout` (or API-only inspection) so legacy files in `data/` are never checked out into CI runners.

## Labels

| Label | Usage |
| --- | --- |
| `area: backend` | FastAPI, SQLite FTS5, Elasticsearch, ETL, Python tests |
| `area: frontend` | React, TypeScript, CSS, accessibility, Playwright |
| `area: ci/devops` | Docker, Nginx, GitHub Actions, Dependabot, releases |
| `security` | Hardening, CSP, rate limiting, privacy, audit findings |
| `dependencies` | Package, action, or base-image updates |
| `breaking-change` | Incompatible API, config, or contract changes |
| `needs-triage` | Newly opened issues awaiting review and prioritization |
| `release` | Release PRs, tags, or changelog updates |

## Enabling Branch Protection Admin Enforcement (When Ready)

While working solo before a collaborator accepts their invite, branch protection keeps `enforce_admins: false` so repository setup and urgent maintainer actions are never deadlocked. Once your teammate joins as a collaborator, enable strict enforcement for everyone in **Settings → Branches** (or via `gh api`) so **even admins** must merge via reviewed PRs.
