"""Habilidades da BNCC: menu de cada jogo e Modo Professor."""
import sys
from playwright.sync_api import sync_playwright
from base import BASE, new_page, launch, ready
fails = []
def check(ok, msg):
    print(("OK   " if ok else "FALHA ") + msg)
    if not ok: fails.append(msg)

with sync_playwright() as p:
    b = launch(p)
    ctx, page, errors = new_page(b)
    page.goto(BASE); ready(page)
    slugs = page.evaluate("JM.catalog.list().map(d => [d.id, d.slug])")
    for gid, slug in slugs:
        page.goto(BASE + "#/" + slug); page.wait_for_timeout(250)
        box = page.locator("#menu-bncc")
        check(box.is_visible() and not box.evaluate("e => e.open"), f"{gid}: bloco BNCC visível e fechado")
        box.locator("summary").click()
        codes = page.locator("#menu-bncc-lista .bncc-code").all_inner_texts()
        expected = page.evaluate(f"JM.bncc.forGame(JM.catalog.byId('{gid}')).map(i => JM.bncc.SKILLS[i.code].label || i.code)")
        check(codes == expected and len(codes) > 0, f"{gid}: códigos {codes}")
        texts = page.locator("#menu-bncc-lista .bncc-text").all_inner_texts()
        check(all(len(t) > 15 for t in texts), f"{gid}: texto oficial presente")
    # Triângulo: "No modo" aparece; Trilha: "Nos níveis"
    page.goto(BASE + "#/quebra-cabeca-triangular"); page.wait_for_timeout(200)
    where = page.locator("#menu-bncc-lista .bncc-where").all_text_contents()
    check(any(w.startswith("No") for w in where), f"Triângulo indica modos: {where}")
    page.goto(BASE + "#/tabuada"); page.wait_for_timeout(200)
    where = page.locator("#menu-bncc-lista .bncc-where").all_text_contents()
    check(where and all("níveis Médio e Difícil" in w for w in where), f"Trilha indica níveis: {where}")
    page.goto(BASE + "#/sudoku"); page.wait_for_timeout(200)
    check("não usa contas" in page.locator("#menu-bncc-nota").text_content(), "Sudoku explica a competência")
    # Ao trocar de jogo o bloco volta fechado
    page.locator("#menu-bncc summary").click()
    page.goto(BASE + "#/kakuro"); page.wait_for_timeout(200)
    check(not page.locator("#menu-bncc").evaluate("e => e.open"), "Bloco fecha ao trocar de jogo")

    # Modo Professor
    page.goto(BASE + "#/professor"); page.wait_for_timeout(300)
    page.select_option("#prof-jogo", "dom")
    page.select_option("#prof-modo", "porcentagens")
    check(page.locator("#prof-bncc-lista .bncc-code").all_inner_texts() == ["EF05MA06"], "Dominó/porcentagens → EF05MA06")
    page.select_option("#prof-modo", "equivalentes")
    check(page.locator("#prof-bncc-lista .bncc-code").all_inner_texts() == ["EF05MA04", "EF06MA07"], "Dominó/equivalentes")
    page.select_option("#prof-jogo", "tab")
    page.select_option("#prof-nivel", "facil")
    check(page.locator("#prof-bncc-lista .bncc-code").all_inner_texts() == ["EF03MA03"], "Trilha fácil")
    page.select_option("#prof-nivel", "dificil")
    check(page.locator("#prof-bncc-lista .bncc-code").all_inner_texts() == ["EF03MA03", "EF04MA04", "EF04MA15"], "Trilha difícil")
    page.click("#prof-form button[type=submit]"); page.wait_for_timeout(300)
    check(page.locator("#prof-bncc-codigos").inner_text() == "BNCC: EF03MA03, EF04MA04, EF04MA15", "Linha de códigos no resultado")
    page.select_option("#prof-jogo", "sud")
    check(page.locator("#prof-bncc-nota").is_visible() and page.locator("#prof-bncc-lista .bncc-code").all_inner_texts() == ["Competência 2"], "Sudoku no professor")
    # histórico mostra de novo com a linha certa
    page.locator("#prof-historico .code-chip").first.click(); page.wait_for_timeout(200)
    check(page.locator("#prof-bncc-codigos").inner_text().startswith("BNCC: EF03MA03"), "Histórico reabre com BNCC")
    check(not errors, f"Sem erros {errors}")
    ctx.close()

    # Larguras e temas, bloco aberto
    for scheme in ("light", "dark"):
        for w in (320, 390, 768, 1366):
            ctx, page, errors = new_page(b, width=w, height=900, mobile=w < 700, scheme=scheme)
            page.goto(BASE + "#/quebra-cabeca-triangular"); ready(page); page.wait_for_timeout(250)
            page.locator("#menu-bncc summary").click(); page.wait_for_timeout(100)
            ov = page.evaluate("document.documentElement.scrollWidth - innerWidth")
            if w in (390, 1366): page.locator("#menu-bncc").scroll_into_view_if_needed(); page.screenshot(path=f"shots/bncc-menu-{scheme}-{w}.png", full_page=True)
            page.goto(BASE + "#/professor"); page.wait_for_timeout(250)
            page.select_option("#prof-jogo", "pyr"); page.click("#prof-form button[type=submit]"); page.wait_for_timeout(250)
            ov2 = page.evaluate("document.documentElement.scrollWidth - innerWidth")
            if w in (390, 1366): page.screenshot(path=f"shots/bncc-prof-{scheme}-{w}.png", full_page=True)
            check(ov <= 0 and ov2 <= 0 and not errors, f"{scheme} {w}px sem estouro ({ov}, {ov2}) {errors}")
            ctx.close()
    b.close()
print("\nFALHAS:", fails or "nenhuma")
