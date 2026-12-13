import time
from playwright.sync_api import sync_playwright
from base import BASE, new_page, launch, ready
routes = ["", "#/quadrado-magico", "#/quadrado-magico/4x4/facil", "#/quebra-cabeca-triangular", "#/quebra-cabeca-triangular/misto",
          "#/piramide", "#/piramide/multiplicacao/dificil", "#/piramide/5", "#/domino-de-fracoes", "#/domino-de-fracoes/figuras/dificil",
          "#/sudoku", "#/sudoku/4x4/facil", "#/sudoku/9x9/dificil", "#/kakuro", "#/kakuro/7x7/medio", "#/kakuro/9x9/dificil",
          "#/tabuada", "#/tabuada/dificil", "#/professor", "#/progresso", "#/desafio-do-dia", "#/desafio/XYZ"]
with sync_playwright() as p:
    b = launch(p)
    ctx, page, errors = new_page(b)
    page.goto(BASE + "index.html"); ready(page)
    for r in routes:
        t = time.time()
        page.evaluate(f"location.hash = {r!r}" if r else "location.hash = '#/'")
        page.wait_for_timeout(250)
        scr = page.evaluate("document.body.dataset.screen")
        extra = ''
        if scr == 'menu': extra = page.evaluate("document.querySelector('#menu-titulo').textContent + ' escolhas=' + document.querySelectorAll('#carta-opcoes input').length")
        print(f"{r or '#/':42s} -> {scr:10s} {time.time()-t:.2f}s {extra}")
    print("\n".join(errors) or "sem erros")
