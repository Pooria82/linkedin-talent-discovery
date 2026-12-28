# ADR 0004 • A read-only synthetic demo

**Status** Proposed for review with the staging branch.

## Context

The full development stack accepts uploads, supports a second index and may mount unverified source files. A public demonstration needs repeatable search and safe failure behavior on a small budget. Local testing must still cover imports and the dual-engine strategy.

## Decision

Default to demo mode with one API process and a dedicated SQLite volume. Generate a fictional, deterministic fixture at build time. Validate its exact bytes before startup, remove synthetic addresses, deduplicate IDs, build a temporary index, check ordered logical rows and atomically publish on the same filesystem. Reopen immutable and validate on restart. Fail startup if the fixture or index is unrecognized. Require a reviewed fingerprint and new volume for fixture changes.

Use one same-origin web proxy. Omit write and diagnostic routes from the demo API, deny writes at the proxy, disable engine overrides and keep temporary comparisons in browser memory. Make unauthenticated imports an explicit loopback development capability.

## Consequences

There is no second search service, account store or writable user state to operate. An operator can rebuild from a trusted image. Protect the volume as trusted infrastructure because the startup check detects mismatches and cannot secure a disk controlled by another writer. This design assumes one replica and a small set of profiles. Revisit tenancy, write authorization, privacy, durability and load limits before any change in scope.

The earlier [dual-engine decision](0001-dual-search-engine-architecture.md) continues to apply to local dual-engine development.
