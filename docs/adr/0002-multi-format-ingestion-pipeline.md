# ADR-002: Multi-Format Ingestion Pipeline and Canonical Data Normalization

## Status
Accepted

## Date
2026-09-05

## Context
Talent profile dumps come in heterogeneous and often malformed formats:
1. Custom multiline text formats (like LinkedIn raw text exports with section headers and delimited fields).
2. RFC 4180 CSV files with varying header casings, escaped strings, and delimiter variations.
3. Nested JSON dumps with varying schema keys (e.g. `skills` as an array vs comma-separated strings; `experience` as objects vs summary strings).

We need an extensible ingestion engine that can safely parse, sanitize, validate, and normalize arbitrary input files into a strictly typed canonical `CandidateProfile` schema.

## Decision
We created a modular ETL pipeline in `app/etl/`:
1. **Format Detectors & Parsers**:
   - `TxtParser`: State-machine parser identifying candidate boundaries (`Candidate N:`, `---`, or URL markers) and tokenizing nested fields.
   - `CsvParser`: Standardized CSV parser mapping varied column aliases (`full_name`, `name`, `Name`, `title`, `headline`, `skills`, `tags`) into canonical keys.
   - `JsonParser`: Schema-resilient parser handling both root array lists and wrapped `{ "candidates": [...] }` dictionaries.
2. **Data Normalization Layer**:
   - Cleans unicode whitespace, strips HTML/markdown artifacts, normalizes location names into hierarchical tokens (`City, State, Country`), and parses experience into normalized integer years.
   - Normalizes skills into lowercase, trimmed, deduplicated keyword arrays.
3. **Dual Ingestion Target**:
   - Validated models are persisted to SQLite relational tables using parameterized batch inserts.
   - Simultaneously, bulk documents are indexed into Elasticsearch via `helpers.bulk` for optimal indexing throughput.
4. **API and UI Ingestion**:
   - `POST /api/v1/ingest` accepts multipart file uploads with auto-format detection.
   - Frontend `DataImportModal` provides intuitive drag-and-drop file ingestion directly in the browser with sample downloads.

## Alternatives Considered

### Direct Database Load without Normalization
- **Pros**: Fastest to implement.
- **Cons**: Inconsistent data shapes, broken search facets, missing field errors during rendering.
- **Rejected**: High risk of runtime exceptions in search and faceting layers.

### External ETL Tool (Airflow / Logstash)
- **Pros**: Industrial data orchestration.
- **Cons**: Substantial infrastructure overhead for a self-contained recruitment application.
- **Rejected**: Unnecessary operational burden when Python state machines and Pydantic provide sufficient performance and reliability.

## Consequences
- High resilience to malformed candidate records: invalid profiles are skipped or flagged without aborting the entire batch.
- Standardized canonical model guarantees seamless frontend rendering without conditional null checks across every field.
- Extensibility: adding a new format (e.g. XML or PDF resumes) only requires implementing a new parser adhering to `BaseParser`.
