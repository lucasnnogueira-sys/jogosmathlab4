"""Simula uma publicação nova e confere a faixa 'Tem uma versão nova'."""
import sys, re, pathlib
from playwright.sync_api import sync_playwright
from base import new_page, launch, ready
from base import SIM_BASE as BASE, SIM
fails = []
def check(ok, msg):
    print(("OK   " if ok else "FALHA ") + msg)
    if not ok: fails.append(msg)
def publish(version, marker):
    sw = SIM / "sw.js"; sw.write_text(re.sub(r"CACHE_VERSION = '[^']+'", f"CACHE_VERSION = '{version}'", sw.read_text()))
    idx = SIM / "index.html"; idx.write_text(re.sub(r'<meta name="versao-teste"[^>]*>\n?', '', idx.read_text()).replace("<head>", f'<head>\n<meta name="versao-teste" content="{marker}">', 1))
def caches(page): return page.evaluate("caches.keys()")
def marker(page): return page.evaluate("document.querySelector('meta[name=versao-teste]')?.content || null")

publish('v3', 'A')
with sync_playwright() as p:
    b = launch(p)
    ctx, page, errors = new_page(b, width=390, height=844, mobile=True, sw="allow")
    page.goto(BASE); ready(page)
    page.wait_for_function("navigator.serviceWorker.controller !== null", timeout=15000)
    page.wait_for_timeout(500)
    check(page.locator("#atualizacao").is_hidden(), "Primeira visita: sem faixa")
    check(caches(page) == ["jogos-matematicos-raiz-v3"], f"Cache inicial {caches(page)}")

    # começa uma partida e faz uma jogada
    page.goto(BASE + "#/sudoku/4x4/facil"); page.wait_for_timeout(600)
    page.locator(".screen:not([hidden]) .ng-cell:not(.is-fixed)").first.click()
    page.locator(".screen:not([hidden]) .keypad-digits .key", has_text="1").first.click()
    page.wait_for_timeout(400)

    publish('v4', 'B')                       # "push" no GitHub
    page.evaluate("navigator.serviceWorker.getRegistration().then(r => r.update())")
    page.wait_for_selector("#atualizacao:not([hidden])", timeout=15000)
    check("partida fica salva" in page.locator("#atualizacao-detalhe").inner_text(), "Durante o jogo avisa que a partida fica salva")
    page.screenshot(path="shots/atualizacao-jogo-390.png")
    check(marker(page) == "A", "Ainda na versão A (nada muda sozinho)")

    # Depois: some; ao reabrir o site, volta
    page.click("#atualizacao-depois")
    check(page.locator("#atualizacao").is_hidden(), "Depois esconde a faixa")
    page.reload(); ready(page); page.wait_for_timeout(800)
    check(page.locator("#atualizacao").is_visible(), "Reabrindo: faixa volta (versão ainda esperando)")
    check(marker(page) == "A", "Reload comum mantém a versão A")
    # recarregar com partida salva abre a pergunta de continuar: fecha
    if page.locator("#pergunta").is_visible():
        page.locator("#pergunta-botoes button", has_text="Continuar").click(); page.wait_for_timeout(300)

    # Atualizar
    page.goto(BASE + "#/"); page.wait_for_timeout(300)
    with page.expect_navigation(timeout=15000):
        page.click("#atualizacao-agora")
    ready(page); page.wait_for_timeout(800)
    check(marker(page) == "B", f"Depois de Atualizar: versão B ({marker(page)})")
    check(caches(page) == ["jogos-matematicos-raiz-v4"], f"Cache antigo apagado {caches(page)}")
    check(page.locator("#atualizacao").is_hidden(), "Faixa some após atualizar")
    saved = page.evaluate("Object.keys(localStorage).filter(k => k.includes('sud:4x4:facil') && !k.includes('rec'))")
    check(len(saved) >= 1, f"Partida continua salva {saved}")
    page.goto(BASE + "#/sudoku/4x4/facil"); page.wait_for_timeout(600)
    check(page.locator("#pergunta").is_visible(), "Ao voltar ao jogo oferece continuar")
    page.locator("#pergunta-botoes button", has_text="Continuar").click(); page.wait_for_timeout(400)
    check(page.locator(".screen:not([hidden]) .ng-cell:not(.is-fixed) .ng-value", has_text="1").count() >= 1, "A jogada feita antes da atualização continua lá")
    real = [e for e in errors if "versao-teste" not in e]
    check(not real, f"Sem erros {real}")
    ctx.close()

    # Visual da faixa no desktop, tema escuro
    ctx, page, errors = new_page(b, width=1366, height=800, sw="block", scheme="dark")
    page.goto(BASE); ready(page)
    page.evaluate("document.getElementById('atualizacao').hidden = false")
    page.screenshot(path="shots/atualizacao-home-1366.png")
    check(page.evaluate("document.documentElement.scrollWidth - innerWidth") <= 0, "Sem estouro 1366")
    ctx.close()
    ctx, page, errors = new_page(b, width=320, height=640, mobile=True, sw="block")
    page.goto(BASE); ready(page)
    page.evaluate("document.getElementById('atualizacao').hidden = false")
    check(page.evaluate("document.documentElement.scrollWidth - innerWidth") <= 0, "Sem estouro 320")
    page.screenshot(path="shots/atualizacao-home-320.png")
    ctx.close(); b.close()
print("\nFALHAS:", fails or "nenhuma")
