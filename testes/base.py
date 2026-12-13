"""Base comum dos testes: endereços, Chrome headless e página pronta.

Os endereços vêm do rodar.py (variáveis de ambiente). Rode sempre por ele:
    python3 testes/rodar.py           # todos
    python3 testes/rodar.py s20 s17   # só alguns
"""
import os
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent                                  # raiz do site (onde está o index.html)
os.chdir(HERE)                                      # fotos vão para testes/shots/
(HERE / "shots").mkdir(exist_ok=True)

BASE = os.environ.get("JM_BASE", "http://127.0.0.1:8766/")          # o site
SIM_BASE = os.environ.get("JM_SIM_BASE", "http://127.0.0.1:8767/")  # cópia que os testes de atualização alteram
SIM = Path(os.environ.get("JM_SIM", "/tmp/jm-sim"))
SUB_BASE = os.environ.get("JM_SUB_BASE", "http://127.0.0.1:8768/jogos-matematicos/")  # site numa subpasta, como no GitHub Pages
import re as _re
CACHE_VERSION = _re.search(r"CACHE_VERSION = '([^']+)'", (ROOT / "sw.js").read_text()).group(1)  # versão atual do cache
CHROME = os.environ.get("JM_CHROME", "/usr/bin/google-chrome")


def new_page(browser, width=1366, height=900, mobile=False, sw="block", scheme="light"):
    ctx = browser.new_context(viewport={"width": width, "height": height}, device_scale_factor=2 if mobile else 1,
                              is_mobile=mobile, has_touch=mobile, service_workers=sw, color_scheme=scheme)
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    page.on("console", lambda m: errors.append(f"console.{m.type}: {m.text}") if m.type in ("error", "warning") and "Service Worker" not in m.text else None)
    return ctx, page, errors


def launch(p):
    if Path(CHROME).exists():
        return p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
    return p.chromium.launch(args=["--no-sandbox"])   # Chromium do próprio Playwright


def ready(page):
    page.wait_for_function("window.JM && window.JM.router && document.body.dataset.screen")
