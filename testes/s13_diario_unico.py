"""Desafio do dia: uma tentativa por dia."""
import sys
from playwright.sync_api import sync_playwright
from base import BASE, new_page, launch, ready
fails = []
def check(ok, msg):
    print(("OK   " if ok else "FALHA ") + msg)
    if not ok: fails.append(msg)
vis = lambda page, sel: page.locator(sel).first.is_visible()

with sync_playwright() as p:
    b = launch(p)
    ctx, page, errors = new_page(b, 390, 844, True)
    page.goto(BASE); ready(page)
    check(vis(page, "#desafio-botao") and page.locator("#desafio-trava").is_hidden(), "Antes: botão Jogar o desafio")
    page.click("#desafio-botao"); page.wait_for_timeout(500)
    screen = page.evaluate("document.body.dataset.screen")
    check(page.evaluate("JM.session.current.config.challengeType") == "diario", f"Abre o desafio ({screen})")
    # Recomeçar funciona antes de terminar
    check(page.locator(".screen:not([hidden]) [data-restart]:visible").count() >= 1, "Recomeçar disponível durante o desafio")
    page.evaluate("JM.session.current.host.solved({})"); page.wait_for_timeout(1000)
    check(page.locator("#vitoria").is_visible(), "Vitória aparece")
    check(page.locator("#vitoria [data-action=novamente]").is_hidden(), "Vitória: sem 'Jogar novamente'")
    check(page.locator("#vitoria [data-action=inicio]").is_visible(), "Vitória: 'Voltar ao início'")
    check("Amanhã" in page.text_content("#vitoria-desafio"), "Vitória avisa do desafio de amanhã")
    page.screenshot(path="shots/diario-vitoria-390.png")
    page.keyboard.press("Escape"); page.wait_for_timeout(300)
    check(page.locator(".screen:not([hidden]) [data-restart]").count() == 0 or all(page.locator(".screen:not([hidden]) [data-restart]").nth(i).is_hidden() for i in range(page.locator(".screen:not([hidden]) [data-restart]").count())), "Tela do jogo: Recomeçar some")
    check(all(page.locator(".screen:not([hidden]) [data-done] [data-action=novamente]").nth(i).is_hidden() for i in range(page.locator(".screen:not([hidden]) [data-done] [data-action=novamente]").count())), "Caixa CONCLUÍDO: sem Jogar novamente")
    # restart() direto não faz nada
    before = page.evaluate("JSON.stringify(JM.session.current.def.getState())")
    page.evaluate("JM.session.restart && JM.session.restart()"); page.wait_for_timeout(300)
    check(page.evaluate("JM.session.current.solved") and page.evaluate("JSON.stringify(JM.session.current.def.getState())") == before, "restart() ignorado depois de concluir")
    page.locator(".screen:not([hidden]) [data-done] [data-action=inicio]").first.click(); page.wait_for_timeout(400)
    check(page.evaluate("document.body.dataset.screen") == "home", "Voltar ao início leva à tela inicial")
    check(page.locator("#desafio-botao").is_hidden() and vis(page, "#desafio-trava"), "Cartão: botão some, aparece 'Feito por hoje!'")
    prox = page.text_content("#desafio-proximo")
    check(prox.startswith("Próximo em ") and "min" in prox, f"Contagem para amanhã: {prox}")
    check("Concluído em" in page.text_content("#desafio-status"), "Mostra o tempo feito")
    page.screenshot(path="shots/diario-cartao-390.png", full_page=True)
    # rota direta bloqueada
    page.goto(BASE + "#/desafio-do-dia"); page.wait_for_timeout(500)
    check(page.evaluate("document.body.dataset.screen") == "home", "#/desafio-do-dia volta para o início")
    check("já fez o desafio de hoje" in page.text_content("#aviso"), "Aviso explica o bloqueio")
    page.reload(); ready(page); page.goto(BASE + "#/desafio-do-dia"); page.wait_for_timeout(500)
    check(page.evaluate("document.body.dataset.screen") == "home", "Bloqueio continua depois de recarregar")
    # o jogo livre do mesmo jogo continua funcionando, com Jogar novamente
    info = page.evaluate("JM.challenges.daily()")
    route = page.evaluate("(i => JM.catalog.routeFor(JM.catalog.byId(i.game), i))", info)
    page.goto(BASE + route); page.wait_for_timeout(500)
    check(page.evaluate("JM.session.current && JM.session.current.config.challengeType") == "livre", "Mesmo jogo no modo livre abre normalmente")
    page.evaluate("JM.session.current.host.solved({})"); page.wait_for_timeout(1000)
    check(page.locator("#vitoria [data-action=novamente]").is_visible() and page.locator("#vitoria [data-action=inicio]").is_hidden(), "Modo livre: Jogar novamente de volta")
    page.keyboard.press("Escape")
    # amanhã libera de novo
    tomorrow = page.evaluate("(() => { const d = new Date(); d.setDate(d.getDate() + 1); return JM.challenges.daily(d).challengeKey; })()")
    check(not page.evaluate(f"!!JM.dailyLog.result('{tomorrow}')"), "Desafio de amanhã continua livre")
    check(page.evaluate("JM.home.untilTomorrow(new Date(2026, 11, 5, 23, 52))") == "8 min" and page.evaluate("JM.home.untilTomorrow(new Date(2026, 11, 5, 8, 50))") == "15 h 10 min", "Contagem formatada")
    check(not errors, f"Sem erros {errors}")
    ctx.close()
    for w in (320, 1366):
        ctx, page, errors = new_page(b, w, 800, w < 700)
        page.goto(BASE); ready(page)
        page.evaluate("JM.dailyLog.complete(JM.util.dateKey(), 95000, 1); JM.home.refresh()")
        ov = page.evaluate("document.documentElement.scrollWidth - innerWidth")
        page.locator(".daily").screenshot(path=f"shots/diario-cartao-{w}.png")
        check(ov <= 0, f"{w}px sem estouro")
        ctx.close()
    b.close()
print("\nFALHAS:", fails or "nenhuma")
