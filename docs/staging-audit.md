# Pre-change findings and implementation plan

Reviewed clean `develop` at `1c93331`. Both remote branches matched it.
Created `feature/synthetic-staging` for a PR to develop. No deployment or repository publication.

| Priority | Observed evidence | Planned verification and change |
| --- | --- | --- |
| P0 privacy | Git tracks three 300-profile exports plus samples of unverified provenance. Lifespan searches parent directories, local Compose mounts data, backend copies its entire context. Three tests read the exports. | Use a generated, byte-checked fictional fixture and dedicated persistent store. Reject foreign databases. Allowlist build contexts and retarget tests to synthetic inputs. |
| P0 write access | Router mounts ingestion unconditionally. Only a rate limit and post-multipart file checks guard it. UI offers three import paths. Metrics, docs, contact fields and request paths are public. | Make demo the default. Omit write and diagnostic routes, redact details, deny writes at the proxy, keep imports an explicit private development feature. Test both applications. |
| P0 topology | Compose publishes insecure ES, API and web ports. Database setting still creates both indexes and checks ES during health and startup. Baseline emitted ES connection errors against the closed loopback stub. | Separate SQLite-only stack, enforce mode for overrides and indexing, bound resources, check real FTS readiness, test volume restart and restore. |
| P0 reproducibility | Unbounded Python direct requirements include tests in the image. npm audit flagged four packages including build dependencies. CI only runs pytest and the TS build. | Split and lock Python requirements. Patch targeted npm packages, audit and exercise pinned container builds. |
| P1 usability | Chrome at 390px measured 678px document width. Results fell offscreen. Profile click left focus on BODY with no accessible dialog. Empty history displayed invented recent searches. | Preserve card/table, filtering, theme and export. Reflow sidebar, add keyboard and focus support, genuine autocomplete, and truthful status. Test both themes and narrow widths. |
| P1 reliability | Typing Python then Enter sent two searches and two redundant facet requests. Search already returns facets. Fallback reads the wrong key. Old results survive failures. Geo filter structure differs between HTTP and SQLite. | One cancellable search per change, correct feedback and recovery, validated ranges and bounded inputs. Verify real browser requests and API behavior. |

The initial isolated archive included only backend and frontend. Pytest reported 228 passed and four skips, 82% line coverage. The three original-data cases and live ES were unavailable by design. Vite 5.4.21 built the production bundle. The baseline browser blocked third-party fonts.
