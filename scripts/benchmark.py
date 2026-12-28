"""Run from backend with psutil installed, against a fresh synthetic SQLite file."""

from concurrent.futures import ThreadPoolExecutor
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import time
from urllib.request import build_opener, ProxyHandler
import psutil

PORT = int(os.getenv("DEV_API_PORT", "8000"))
if not 1 <= PORT <= 65535:
    raise ValueError("Invalid DEV_API_PORT")
BASE = f"http://127.0.0.1:{PORT}/api/v1/"


def request(path: str) -> float:
    client = build_opener(ProxyHandler({}))
    start = time.perf_counter()
    with client.open(BASE + path, timeout=5) as res:
        assert res.status == 200 and res.read()
    return (time.perf_counter() - start) * 1000


def report(label: str, times: list[float]) -> None:
    values = sorted(times)
    print(
        label,
        "median/p95 ms",
        round((values[9] + values[10]) / 2, 2),
        round(values[18], 2),
    )


with tempfile.TemporaryDirectory() as work:
    seed = Path(work) / "synthetic.json"
    subprocess.run(
        [sys.executable, os.getenv("GENERATOR", "app/synthetic.py"), str(seed)],
        check=True,
    )
    env = dict(
        os.environ,
        SEARCH_ENGINE="database",
        DEMO_MODE="true",
        DEFAULT_DATASET_PATH=str(seed),
        DATABASE_URL=f"sqlite:///{work}/demo.db",
        ELASTICSEARCH_URL="http://127.0.0.1:1",
        LOG_LEVEL="WARNING",
    )
    cold = time.perf_counter()
    server = subprocess.Popen(
        [
            sys.executable,
            "-m",
            "uvicorn",
            "app.main:app",
            "--port",
            str(PORT),
            "--no-access-log",
            "--no-proxy-headers",
        ],
        env=env,
    )
    try:
        proc = psutil.Process(server.pid)
        while True:
            if server.poll() is not None or time.perf_counter() - cold > 30:
                raise RuntimeError("Start failed")
            try:
                request("health")
                break
            except OSError:
                time.sleep(0.025)
        print("cold ms", round((time.perf_counter() - cold) * 1000))
        proc = (proc.children(recursive=True) or [proc])[-1]
        cpu = proc.cpu_times()
        start = time.perf_counter()
        paths = ["search?q=python", "search/autocomplete?prefix=py", "facets?q=python"]
        for path in paths:
            report(path, [request(path) for _ in range(20)])
        with ThreadPoolExecutor(max_workers=4) as pool:
            report("4 concurrent", list(pool.map(request, [paths[0]] * 20)))
        end = proc.cpu_times()
        print(
            "CPU s",
            round(end.system + end.user - cpu.system - cpu.user, 3),
            "wall s",
            round(time.perf_counter() - start, 3),
            "RSS MiB",
            round(proc.memory_info().rss / 2**20, 2),
            "DB KiB",
            Path(work, "demo.db").stat().st_size / 1024,
            flush=True,
        )
        if "--browser" in sys.argv:
            preview = subprocess.Popen(
                [
                    "node",
                    "node_modules/vite/bin/vite.js",
                    "preview",
                    "--host",
                    "127.0.0.1",
                    "--port",
                    "14300",
                    "--strictPort",
                ],
                cwd="../frontend",
            )
            try:
                time.sleep(2)
                if preview.poll() is not None:
                    raise RuntimeError("Could not start preview")
                subprocess.run(
                    [
                        os.environ.get("PLAYWRIGHT_PYTHON", sys.executable),
                        str(Path(__file__).with_name("browser_benchmark.py")),
                        "14300",
                    ],
                    check=True,
                )
            finally:
                preview.terminate()
                preview.wait(timeout=10)
    finally:
        # On Windows a venv launcher may own the worker as a child process.
        for child in psutil.Process(server.pid).children(recursive=True) if server.poll() is None else []:
            child.terminate()
        server.terminate()
        server.wait(timeout=10)
