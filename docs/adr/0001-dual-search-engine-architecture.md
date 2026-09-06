# ADR-001: Dual Search Engine Strategy (Elasticsearch 8.x + SQLite Fallback)

## Status
Accepted

## Date
2026-09-05

## Context
The talent search platform requires sub-100ms response times across complex multi-field queries, fuzzy matching for typo tolerance, full-text ranking, and faceted aggregations across large candidate datasets (tens to hundreds of thousands of profiles).

However, introducing an external search cluster (Elasticsearch) brings operational complexity:
1. Local developers or lightweight environments may not always have Docker or high-memory JVM resources available.
2. In production, network partitions or cluster rebalancing could temporarily degrade Elasticsearch availability.
3. The platform must remain fully functional and testable in standalone, minimal-resource environments.

## Decision
We implemented a **Dual Search Engine Strategy**:
1. **Primary Engine**: Elasticsearch 8.x with custom analyzers (`edge_ngram`, `fuzzy` multi-match with BM25 scoring) and post-filter aggregations.
2. **Fallback Engine**: SQLite with Full-Text Search (FTS5) using parameterized queries, sub-queries for relationship tables, and dynamic SQL generation.
3. **Engine Selector & Auto-Failover**:
   - The search API accepts an explicit `engine` query parameter (`elasticsearch` or `database`).
   - If `elasticsearch` is requested but the cluster is unreachable, the system automatically falls back to `database` mode and informs the client via response metadata (`engine: "database"` and `warning: "Elasticsearch unavailable, failed over to database"`).
   - Ingestion automatically updates both stores in a single transaction pipeline.

## Alternatives Considered

### Elasticsearch Only
- **Pros**: Richest search capabilities, native distributed scaling, highly optimized aggregations.
- **Cons**: Hard dependency; local testing without Docker is painful; system crashes completely if Elasticsearch goes down.
- **Rejected**: Fails resilience and standalone execution goals.

### PostgreSQL with pg_trgm / tsvector
- **Pros**: Single relational database, decent full-text search, ACID guarantees.
- **Cons**: Still requires running an external DBMS service; faceting performance on large multi-value arrays is significantly slower than Lucene-based inverted indices.
- **Rejected**: Does not eliminate external service dependency while offering inferior text analytics compared to Elasticsearch.

### SQLite FTS Only
- **Pros**: Zero configuration, single-file embedded database, ultra-lightweight.
- **Cons**: Poor support for multi-field aggregations, lacks native fuzzy edit distance algorithms, slower for high-concurrency faceted discovery.
- **Rejected**: Unsuitable as the primary search engine for production talent discovery.

## Consequences
- The platform can run in a zero-dependency local mode using just SQLite, while providing production-grade Elasticsearch capabilities when deployed via Docker Compose.
- Both search drivers implement the unified `AbstractSearchEngine` protocol, ensuring interchangeable query interfaces and consistent response models.
- Dual indexing adds a slight overhead during ingestion (~15% write time increase), which is negligible compared to read performance and resilience benefits.
