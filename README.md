# LinkedIn Search & Intelligence Engine

A full-stack, dual-engine search platform built to ingest, normalize, and explore rich LinkedIn profile datasets with sub-millisecond query performance and faceted filtering.

---

## Key Architecture Highlights

- **Dual-Engine Search Strategy**:
  - **Elasticsearch 8.x** (Primary): Full-text search, N-gram autocomplete, fuzzy match tolerance, keyword highlighting, and faceted aggregations.
  - **Database Full-Text Search** (Fallback): Standalone SQL-based full-text querying without external infrastructure requirements.
- **Multi-Format Ingestion Pipeline**: Native ETL support for `.txt` (delimited), `.csv` (RFC 4180), and structured `.json`.
- **Advanced Faceted Exploration**: Deep multidimensional filtering across skills, companies, industries, job titles, geographical regions, and experience ranges.
- **Production-Grade API**: Built on FastAPI with strict Pydantic V2 validation, automated OpenAPI documentation, and structured error responses.
- **Modern Responsive UI**: Built with React 18, TypeScript, custom design tokens, dark/light theme toggle, and drawer-based detail inspection.

---

## Directory Structure

```text
├── backend/
│   ├── app/
│   │   ├── api/v1/          # Route handlers & endpoints
│   │   ├── core/            # Configuration & logging settings
│   │   ├── models/          # Pydantic schemas & canonical models
│   │   ├── services/        # Search engine drivers & business logic
│   │   ├── etl/             # Parsers, sanitizers & normalizers
│   │   └── main.py          # FastAPI application factory
│   ├── tests/               # Automated unit & integration tests
│   ├── Dockerfile           # Multi-stage Python 3.12 container
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/      # UI components (sidebar, search bar, cards, modal)
│   │   ├── hooks/           # Data fetching and search state hooks
│   │   ├── types/           # TypeScript contracts
│   │   ├── App.tsx          # Root application container
│   │   ├── main.tsx         # React DOM entrypoint
│   │   └── index.css        # Design tokens & glassmorphism system
│   ├── Dockerfile           # Optimized multi-stage Nginx container
│   └── package.json
├── data/                    # Datasets and multi-format test files
├── docs/                    # Technical specifications and API contracts
├── docker-compose.yml       # Multi-container orchestration
└── .env.example             # Configuration blueprint
```

---

## Quick Start with Docker

The entire platform (Elasticsearch, Backend API, and Frontend) can be launched with a single command:

```bash
docker compose up --build
```

- **Frontend Client**: `http://localhost:3000`
- **Backend API**: `http://localhost:8000`
- **Interactive Swagger Docs**: `http://localhost:8000/api/v1/docs`
- **Elasticsearch Cluster**: `http://localhost:9200`

---

## Local Development Setup

### Backend

```bash
cd backend
python -m venv .venv
# On Windows:
.\.venv\Scripts\activate
# On Linux/macOS:
source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

The frontend dev server runs at `http://localhost:3000` and automatically proxies `/api` calls to `http://localhost:8000`.
