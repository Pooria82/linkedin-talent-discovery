"""Check the dedicated local Compose project after building it. Never targets a remote URL."""

import hashlib
import json
from pathlib import Path
import subprocess
import tempfile
import time
from urllib.request import build_opener, ProxyHandler

COMPOSE = [
    "compose",
    "-p",
    "siberianqa",
    "--env-file",
    ".env.demo.example",
    "-f",
    "compose.demo.yml",
]
client = build_opener(ProxyHandler({}))


def docker(*args: str) -> str:
    return subprocess.check_output(["docker", *args], text=True).strip()


def api(path: str) -> dict:
    with client.open("http://127.0.0.1:14301/api/v1/" + path, timeout=5) as response:
        return json.load(response)


def snapshot() -> str:
    return docker(
        *COMPOSE,
        "exec",
        "-T",
        "backend",
        "python",
        "-c",
        """from pathlib import Path
import os,hashlib,importlib.util
file=Path('/app/data/demo.db')
assert os.geteuid()==10001 and os.access(file.parent,os.W_OK)
assert all(f.suffix=='.py' for f in Path('/app/app').rglob('*') if f.is_file())
assert not any(f.name.startswith('candidates_') or f.name.startswith('.env') for f in Path('/app').rglob('*'))
assert all(importlib.util.find_spec(pkg) is None for pkg in ('pip', 'ensurepip', 'pytest', 'mypy', 'ruff'))
print(hashlib.sha256(file.read_bytes()).hexdigest(), file.stat().st_mtime_ns)""",
    )


def main() -> None:
    config = json.loads(docker(*COMPOSE, "config", "--format", "json"))
    services = config["services"]
    assert sorted(services) == ["backend", "frontend"] and not services["backend"].get("ports")
    assert services["frontend"]["ports"][0]["host_ip"] == "127.0.0.1"
    assert services["backend"]["environment"]["DEMO_MODE"] == "true"
    for service in services:
        cid = docker(*COMPOSE, "ps", "-q", service)
        info = json.loads(docker("inspect", cid))[0]
        assert info["State"]["Health"]["Status"] == "healthy"
        if service == "backend":
            assert not info["HostConfig"]["PortBindings"]
    assert api("ready") == {"status": "ready"}
    assert api("search")["pagination"]["totalItems"] == 300
    before = snapshot()
    with tempfile.TemporaryDirectory() as temp:
        dest = Path(temp) / "copy.db"
        docker(*COMPOSE, "cp", "backend:/app/data/demo.db", str(dest))
        backup = dest.read_bytes()
        digest = hashlib.sha256(backup).hexdigest()
        assert digest == before.split()[0]
        # Stream bytes without exposing the private host directory to the container UID.
        subprocess.run(
            [
                "docker",
                "run",
                "--rm",
                "--network",
                "none",
                "-i",
                "siberianqa-backend",
                "python",
                "-c",
                """from pathlib import Path
import hashlib, os, sys
from app.demo import initialize
from app.services.search.sqlite import SqliteSearchService
assert os.geteuid() == 10001
target = Path("/app/data/restore.db")
assert not target.exists()
target.write_bytes(sys.stdin.buffer.read())
assert hashlib.sha256(target.read_bytes()).hexdigest() == sys.argv[1]
db = SqliteSearchService(db_path=str(target))
initialize(db, Path("/app/synthetic.json"))
assert db.read_only and db.count_profiles() == 300
assert db.search(query="python").pagination.total_items == 121
print("Restore validated")""",
                digest,
            ],
            input=backup,
            check=True,
        )
    docker(*COMPOSE, "restart", "backend")
    for _ in range(60):
        try:
            if api("ready") == {"status": "ready"}:
                break
        except OSError:
            time.sleep(0.5)
    assert api("ready") == {"status": "ready"} and snapshot() == before
    marker = "synthetic-log-marker"
    assert api("search?q=" + marker)["pagination"]["totalItems"] == 0
    assert marker not in docker(*COMPOSE, "logs", "--no-color")
    print("Readiness, topology, image, non-root write access, log privacy and unchanged restart passed")


if __name__ == "__main__":
    main()
