"""Sem rolagem lateral em 320, 390, 768 e 1366 px (claro e escuro) em todas as telas e janelas; sem erros."""
from playwright.sync_api import sync_playwright
from base import BASE, new_page, launch, ready
ROUTES = ["", "#/quadrado-magico", "#/quadrado-magico/5x5/dificil", "#/quebra-cabeca-triangular", "#/quebra-cabeca-triangular/misto",
          "#/piramide", "#/piramide/soma/dificil", "#/piramide/multiplicacao/medio", "#/domino-de-fracoes", "#/domino-de-fracoes/figuras/dificil",
          "#/domino-de-fracoes/porcentagens/medio", "#/sudoku", "#/sudoku/9x9/dificil", "#/sudoku/6x6/facil", "#/kakuro", "#/kakuro/9x9/dificil",
          "#/kakuro/5x5/facil", "#/tabuada", "#/tabuada/dificil", "#/professor", "#/progresso", "#/desafio-do-dia"]
DIALOGS = ["ajuda-ms", "ajuda-tri", "ajuda-pyr", "ajuda-dom", "ajuda-sud", "ajuda-kak", "ajuda-tab", "vitoria", "pausa"]
problems = []
with sync_playwright() as p:
    b = launch(p)
    for scheme in ("light", "dark"):
        for label, (w, h, mob) in {"cel320": (320, 640, True), "cel390": (390, 844, True), "tablet": (768, 1024, True), "desk": (1366, 900, False)}.items():
            ctx, page, errors = new_page(b, w, h, mob, scheme=scheme)
            page.goto(BASE + "index.html"); ready(page)
            for route in ROUTES:
                page.evaluate(f"location.hash = {route!r}" if route else "location.hash = '#/'")
                page.wait_for_timeout(220)
                if route == "#/tabuada/dificil": page.click("#tt-comecar"); page.wait_for_timeout(150)
                if route == "#/professor": page.click("#prof-form button[type=submit]"); page.wait_for_timeout(150)
                sw = page.evaluate("document.documentElement.scrollWidth")
                if sw > w:
                    wide = page.evaluate(f"[...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > {w} + 1 && e.offsetParent !== null && !e.closest('.carousel-viewport')).slice(0, 4).map(e => e.tagName + '.' + e.className)")
                    problems.append(f"{scheme} {label} {route or '#/'}: {sw}px {wide}")
            page.evaluate("location.hash = '#/quadrado-magico/3x3/facil'"); page.wait_for_timeout(200)
            for d in DIALOGS:
                page.evaluate(f"JM.dialogs.open('{d}')"); page.wait_for_timeout(120)
                box = page.evaluate(f"(() => {{ const r = document.querySelector('#{d} .dialog-inner').getBoundingClientRect(); return [r.left, r.right, r.width]; }})()")
                if box[0] < -1 or box[1] > w + 1: problems.append(f"{scheme} {label} janela {d}: {box}")
                page.evaluate("JM.dialogs.closeAll()")
            if errors: problems.append(f"{scheme} {label} erros: {errors[:3]}")
            print(scheme, label, "ok")
            ctx.close()
print("PROBLEMAS:", problems or "nenhum")
