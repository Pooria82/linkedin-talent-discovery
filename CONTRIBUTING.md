# Contributing to LinkedIn Talent Search & Discovery Engine

Thank you for your interest in contributing! This document outlines our development process, code conventions, testing practices, and release lifecycle.

---

## Code of Conduct

We are committed to providing a welcoming, inclusive, and professional environment for all contributors. Please adhere to respectful communication and constructive collaboration at all times.

---

## Development Workflow

### 1. Branching Strategy

We follow a GitFlow-inspired branching strategy:
- `main`: Production-ready, stable releases only.
- `develop`: Integration branch for tested features and ongoing work.
- `feature/<feature-name>`: Feature branches cut from `develop`.
- `fix/<bug-name>`: Bug fix branches cut from `develop`.
- `hotfix/<issue-name>`: Critical production fixes cut directly from `main`.

### 2. Getting Started

1. Fork the repository and clone your fork locally:
   ```bash
   git clone https://github.com/your-org/siberian-talent-search.git
   cd siberian-talent-search
   git checkout -b feature/my-new-feature
   ```

2. Follow the [README.md](README.md) instructions to set up your local development environment or start the stack via Docker:
   ```bash
   docker compose up --build
   ```

---

## Coding Standards & Guidelines

### Backend (Python / FastAPI)
- **Runtime**: Python 3.12+
- **Formatting & Linting**: Follow PEP 8 standards. Use `black`, `isort`, and `flake8` if configured.
- **Type Annotations**: Strict typing is required across all function signatures and Pydantic models.
- **Data Validation**: Use Pydantic V2 schemas for request parameters and response models.
- **Error Handling**: Throw `HTTPException` with standardized structured error details. Never leak raw database stack traces to clients.
- **Security**: Always use parameterized queries (prepared statements) to prevent SQL injection. Escape Elasticsearch special characters when necessary.

### Frontend (React 18 / TypeScript)
- **Framework**: React 18 with TypeScript in Strict Mode.
- **Styling**: Vanilla CSS utilizing custom design tokens defined in `frontend/src/index.css`. No utility-class sprawl. Support both dark and light modes.
- **Components**: Reusable, accessible (WCAG 2.1 AA compliant), modular components with defined prop interfaces.
- **No Hardcoded Strings**: All UI text must be in English. No non-English UI strings in production source code.

---

## Testing Requirements

Every pull request must maintain or increase existing test coverage. Pull requests with breaking changes or untested code paths will not be merged.

### Backend Tests
Run the test suite using `pytest`:
```bash
cd backend
pytest -v --cov=app --cov-report=term-missing
```

- **Unit tests**: Located in `backend/tests/test_parsers_unit.py` (parsers, normalizers, edge cases).
- **Integration tests**: Located in `backend/tests/test_search_integration.py` (Elasticsearch, SQLite FTS, API endpoints).

### Frontend Verification
```bash
cd frontend
npm run lint
npm run build
```

---

## Commit Message Conventions

We adhere to the [Conventional Commits](https://www.conventionalcommits.org/) specification:

```text
<type>(<scope>): <subject>

<body>

<footer>
```

### Allowed Types
- `feat`: A new user-facing feature or enhancement.
- `fix`: A bug fix.
- `docs`: Documentation updates (README, ADRs, comments).
- `style`: Code style changes (formatting, missing semi-colons, no functional change).
- `refactor`: Code changes that neither fix a bug nor add a feature.
- `perf`: Performance improvements.
- `test`: Adding or correcting tests.
- `chore`: Build process, dependency updates, or auxiliary tool changes.

### Examples
- `feat(search): add disjunctive facet filtering for experience levels`
- `fix(etl): sanitize multiline JSON fields in LinkedIn dump parser`
- `docs(adr): record decision on Elasticsearch dual-engine architecture`

---

## Pull Request Checklist

Before submitting a PR, verify:
- [ ] Code builds without errors (`npm run build` & python syntax check).
- [ ] Automated tests pass (`pytest`).
- [ ] Test coverage is maintained (target: >85%).
- [ ] All new functions and public APIs are documented.
- [ ] Architectural decisions are captured in `docs/adr/` if applicable.
- [ ] No temporary debug logs or sensitive credentials are committed.
- [ ] Commit history is clean and follows conventional commit format.
