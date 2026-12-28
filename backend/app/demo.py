"""Initialize a single-writer demo volume, then serve only the approved index."""

import hashlib
import json
import os
import tempfile
from pathlib import Path

from app.etl.sanitizer import ProfileSanitizer
from app.services.search.sqlite import SqliteSearchService
from app.synthetic import COUNT, payload

# Reviewed logical rows, independent of SQLite's on-disk layout. A fixture or
# schema change requires review and a new volume, never an in-place migration.
EXPECTED = "d00194ab3b21b1d03c6aa515a89b32807a10be0bf6ddcd11d56853946de94dd9"


def fingerprint(store: SqliteSearchService) -> str:
    """Check all columns used by summaries, facets, suggestions and highlights."""
    digest = hashlib.sha256()
    with store.get_connection() as conn:
        for table in ("profiles", "profiles_fts", "experiences", "education"):
            for row in conn.execute(f"SELECT * FROM {table} ORDER BY id"):
                digest.update(json.dumps(tuple(row), allow_nan=False).encode())
    return digest.hexdigest()


def initialize(store: SqliteSearchService, seed: Path) -> None:
    """Publish a complete index atomically. Never adopt or overwrite foreign data."""
    expected = payload()
    if not seed.is_file() or seed.stat().st_size != len(expected) or seed.read_bytes() != expected:
        raise RuntimeError("Missing or unrecognized synthetic fixture")
    target = Path(store.db_path)
    if target.is_symlink() or any(
        Path(str(target) + suffix).exists() for suffix in ("-wal", "-shm", "-journal")
    ):
        raise RuntimeError("Use a dedicated clean demo volume")
    if not target.exists():
        rows = {r["id"]: r for r in json.loads(expected)}
        for row in rows.values():
            row.pop("emails", None)
        profiles = [ProfileSanitizer.sanitize_record(r) for r in rows.values()]
        with tempfile.TemporaryDirectory(dir=target.parent) as temp:
            staged = SqliteSearchService(db_path=str(Path(temp) / "index.db"))
            if staged.index_profiles(profiles) != (COUNT, 0) or fingerprint(staged) != EXPECTED:
                raise RuntimeError("Synthetic index verification failed")
            os.replace(staged.db_path, target)
    store.read_only = True
    if fingerprint(store) != EXPECTED or not store.is_healthy():
        raise RuntimeError("Unrecognized database. Restore a verified demo backup or use a new volume.")
