"""Subpasta do GitHub Pages (usuario.github.io/repositorio/) e abertura direta do arquivo (duplo clique)."""
import re
from playwright.sync_api import sync_playwright
from base import new_page, launch, ready, SUB_BASE, ROOT
fails = []
def check(c, msg):
    print(("OK   " if c else "FALHA ") + msg)
    if not c: fails.append(msg)
# Comentário de CSS aberto que engole regras (aconteceu numa limpeza: "/* Ficha {" sem "*/")
css = (ROOT / "css/style.css").read_text()
swallowed = [css[:m.start()].count("\n") + 1 for m in re.finditer(r"/\*.*?\*/", css, re.S) if "{" in m.group(0)]
check(not swallowed, f"CSS sem comentário que engole regras {swallowed[:5]}")
try:
    with sync_playwright() as p:
        b = launch(p)
        ctx, page, errors = new_page(b, sw="allow")
        page.goto(SUB_BASE + ""); ready(page)
        check(page.evaluate("document.body.dataset.screen") == "home", "Abre em /jogos-matematicos/ (subpasta)")
        page.evaluate("location.hash = '#/professor'"); page.wait_for_timeout(200)
        page.click("#prof-form button[type=submit]")
        link = page.input_value("#prof-link")
        check(link.startswith(SUB_BASE + "?game=quadrado"), f"Link do professor mantém a subpasta ({link})")
        page.goto(link); ready(page); page.wait_for_timeout(300)
        check(page.evaluate("document.body.dataset.screen") == "jogo-ms", "Link do professor funciona na subpasta")
        page.evaluate("navigator.serviceWorker.ready"); page.wait_for_timeout(1200)
        scope = page.evaluate("navigator.serviceWorker.getRegistration().then(r => r && r.scope)")
        check(scope == SUB_BASE + "", f"Service Worker com escopo da subpasta ({scope})")
        check(not errors, f"Sem erros {errors[:3]}")
        ctx.close()
        ctx, page, errors = new_page(b)
        page.goto((ROOT / "index.html").as_uri()); ready(page)
        page.evaluate("location.hash = '#/sudoku/4x4/facil'"); page.wait_for_timeout(300)
        check(page.evaluate("document.body.dataset.screen") == "jogo-sud" and page.locator("#sd-tabuleiro .ng-cell").count() == 16, "Abre também com duplo clique no index.html (file://)")
        # Em file:// o Chrome recusa os <link rel=preload> de fonte (CORS), mas o @font-face carrega igual.
        page.wait_for_timeout(500)
        fonts = page.evaluate("[...document.fonts].filter(f => f.status !== 'loaded' && f.status !== 'unloaded').map(f => f.family + ' ' + f.status)")
        check(page.evaluate("document.fonts.check('900 16px Inter') && document.fonts.check('700 16px Inter')") and not fonts, f"Fontes carregam em file:// {fonts}")
        real = [e for e in errors if not re.search(r"assets/fonts/|preload|Failed to load resource", e)]
        check(not real, f"Sem erros em file:// (fora as pré-cargas de fonte) {real[:3]}")
finally:
    pass
print("\nFALHAS:", fails or "nenhuma")
