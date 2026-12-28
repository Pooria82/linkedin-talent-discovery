# Legacy data quarantine

The three `candidates_300.*` exports and the files under `samples/` are tracked legacy material. Their provenance and permission for publication have not been established. Treat them as potentially personal. Do not copy them into the demo, CI artifacts, a provider build, tests or public examples.

Generate a new fictional fixture from `backend/` with `python app/synthetic.py synthetic.json`. The demo build does this independently. It never needs a mount from this directory.

The original files and history remain intact. The repository owner should separately verify rights, repository visibility, forks and past releases. Restrict access where appropriate, replace tracked samples with generated fixtures on approval and assess whether historical copies require coordinated removal. Review access logs and rotate any credentials discovered during that investigation. Any history rewrite, public release or access change requires a separate decision.
