"""PWA: Service Worker guarda tudo (cache-first) e o site abre sem internet, inclusive pelo link do professor."""
from playwright.sync_api import sync_playwright
from base import BASE, new_page, launch, ready, CACHE_VERSION
fails = []
def check(c, msg):
    print(("OK   " if c else "FALHA ") + msg)
    if not c: fails.append(msg)
with sync_playwright() as p:
    b = launch(p)
    ctx, page, errors = new_page(b, sw="allow")
    page.goto(BASE + "index.html"); ready(page)
    page.wait_for_function("navigator.serviceWorker && navigator.serviceWorker.controller !== null || (navigator.serviceWorker.ready && false)", timeout=1000) if False else None
    page.evaluate("navigator.serviceWorker.ready")
    page.wait_for_timeout(1500)
    info = page.evaluate("""(async () => { const keys = await caches.keys(); const c = await caches.open(keys[0]); const reqs = await c.keys();
        return { keys, count: reqs.length, urls: reqs.map(r => new URL(r.url).pathname) }; })()""")
    check(info["keys"] == [f"jogos-matematicos-raiz-{CACHE_VERSION}"], f"Cache com o nome da versão ({info['keys']})")
    check(info["count"] >= 38, f"Pré-cache com todos os arquivos ({info['count']})")
    manifest = page.evaluate("fetch('./manifest.json').then(r => r.json())")
    check(manifest["start_url"] == "./" and manifest["scope"] == "./" and manifest["display"] == "standalone" and manifest["orientation"] == "any"
          and all(i["src"].startswith("./assets/icons/") for i in manifest["icons"]), "manifest.json com caminhos relativos e ícones em ./assets/icons/")
    page.reload(); ready(page)
    check(page.evaluate("!!navigator.serviceWorker.controller"), "Service Worker controla a página")
    ctx.set_offline(True)
    for route in ["index.html", "index.html#/sudoku/9x9/medio", "index.html#/tabuada/facil", "index.html#/progresso", "?game=kakuro&mode=5x5&diff=facil&seed=PROF1234"]:
        page.goto(BASE + route); ready(page); page.wait_for_timeout(400)
        scr = page.evaluate("document.body.dataset.screen")
        fonts = page.evaluate("document.fonts.check('800 20px Inter')")
        check(scr != "" and fonts, f"Sem internet: {route} abre ({scr})")
    check(page.evaluate("document.body.dataset.screen") == "jogo-kak" and page.evaluate("location.hash") == "#/desafio/KK-5X5-FAC-1234", "Sem internet: link do professor abre o desafio certo")
    ctx.set_offline(False)
    # O navegador (ou outro site do mesmo endereço) apagou o cache: a próxima visita com internet guarda tudo de novo
    page.evaluate("caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k))))")
    page.goto(BASE); ready(page)
    size = "(async () => { let n = 0; for (const k of await caches.keys()) n = Math.max(n, (await (await caches.open(k)).keys()).length); return n; })()"
    for _ in range(40):
        refilled = page.evaluate(size) >= info["count"]
        if refilled: break
        page.wait_for_timeout(200)
    check(refilled, "Cache apagado: os arquivos são guardados de novo na próxima visita")
    ctx.set_offline(True)
    try:
        page.goto(BASE + "index.html#/kakuro/5x5/facil", timeout=5000); page.reload(timeout=5000); ready(page); again = True
    except Exception: again = False
    check(again, "Cache apagado e refeito: continua abrindo sem internet")
    ctx.set_offline(False)
    check(not [e for e in errors if "Failed to load" not in e], f"Sem erros {errors[:3]}")
    print("\nFALHAS:", fails or "nenhuma")
