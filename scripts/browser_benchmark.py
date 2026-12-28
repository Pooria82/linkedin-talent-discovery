"""Compare first result and search update in local production previews with system Chrome."""

from statistics import median
import sys
import time
from playwright.sync_api import sync_playwright

origin = "http://127.0.0.1:" + str(int(sys.argv[1]))
runs = []
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome")
    for _ in range(5):
        page = browser.new_page(viewport={"width": 1360, "height": 860})
        page.route(
            "**/*",
            lambda route: route.continue_() if route.request.url.startswith(origin + "/") else route.abort(),
        )
        start = time.perf_counter()
        page.goto(origin)
        page.get_by_text("Aven Valewisp", exact=True).first.wait_for()
        first = time.perf_counter()
        page.keyboard.press("/")
        page.keyboard.type("python")
        page.wait_for_function(
            "() => !document.body.innerText.includes('Mira Valewisp') && document.body.innerText.includes('121')"
        )
        runs.append((round(1000 * (first - start)), round(1000 * (time.perf_counter() - first))))
        page.close()
    browser.close()
print("first visible, query update ms", runs, "medians", list(map(median, zip(*runs))))
